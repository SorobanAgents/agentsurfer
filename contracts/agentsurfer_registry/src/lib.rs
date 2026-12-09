#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Bytes,
    BytesN, Env,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum SurferError {
    InvalidBounty = 1,
    JobNotFound = 2,
    JobAlreadySettled = 3,
    ZeroDigest = 4,
    DomainDigestMismatch = 5,
    DataDigestMismatch = 6,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ExtractionBountyJob {
    pub job_id: u64,
    pub requester: Address,
    pub token: Address,
    pub target_domain_hash: BytesN<32>,
    pub bounty_stroops: i128,
    pub agent: Option<Address>,
    pub data_hash: Option<BytesN<32>>,
    pub settled: bool,
    pub verified_ledger: u32,
}

#[contracttype]
pub enum DataKey {
    Job(u64),
    TotalJobs,
    AgentTaskCount(Address),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SurferBountySettledEvent {
    pub job_id: u64,
    pub agent: Address,
    pub bounty_stroops: i128,
    pub data_hash: BytesN<32>,
}

#[contract]
pub struct AgentSurferRegistry;

#[contractimpl]
impl AgentSurferRegistry {
    /// Posts a funded SAC bounty for zero-API web extraction of a specific domain digest.
    pub fn post_extraction_job(
        env: Env,
        requester: Address,
        token: Address,
        target_domain_hash: BytesN<32>,
        bounty_stroops: i128,
    ) -> Result<u64, SurferError> {
        requester.require_auth();
        if bounty_stroops <= 0 {
            return Err(SurferError::InvalidBounty);
        }
        if target_domain_hash == BytesN::from_array(&env, &[0u8; 32]) {
            return Err(SurferError::ZeroDigest);
        }

        token::Client::new(&env, &token).transfer(
            &requester,
            &env.current_contract_address(),
            &bounty_stroops,
        );

        let job_id: u64 = env
            .storage()
            .persistent()
            .get(&DataKey::TotalJobs)
            .unwrap_or(0u64)
            + 1;

        let job = ExtractionBountyJob {
            job_id,
            requester,
            token,
            target_domain_hash,
            bounty_stroops,
            agent: None,
            data_hash: None,
            settled: false,
            verified_ledger: 0,
        };

        env.storage().persistent().set(&DataKey::Job(job_id), &job);
        env.storage()
            .persistent()
            .set(&DataKey::TotalJobs, &job_id);
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Job(job_id), 100_000, 200_000);

        Ok(job_id)
    }

    /// Submits extracted payload & domain proof; contract verifies SHA-256 on-chain before releasing SAC bounty.
    pub fn settle_extraction_job(
        env: Env,
        agent: Address,
        job_id: u64,
        domain_bytes: Bytes,
        extracted_payload: Bytes,
    ) -> Result<BytesN<32>, SurferError> {
        agent.require_auth();
        let mut job: ExtractionBountyJob = env
            .storage()
            .persistent()
            .get(&DataKey::Job(job_id))
            .ok_or(SurferError::JobNotFound)?;

        if job.settled {
            return Err(SurferError::JobAlreadySettled);
        }

        let computed_domain: BytesN<32> = env.crypto().sha256(&domain_bytes).into();
        if computed_domain != job.target_domain_hash {
            return Err(SurferError::DomainDigestMismatch);
        }

        if extracted_payload.is_empty() {
            return Err(SurferError::DataDigestMismatch);
        }
        let data_hash: BytesN<32> = env.crypto().sha256(&extracted_payload).into();

        job.settled = true;
        job.agent = Some(agent.clone());
        job.data_hash = Some(data_hash.clone());
        job.verified_ledger = env.ledger().sequence();
        env.storage().persistent().set(&DataKey::Job(job_id), &job);

        let agent_count: u32 = env
            .storage()
            .persistent()
            .get(&DataKey::AgentTaskCount(agent.clone()))
            .unwrap_or(0)
            + 1;
        env.storage()
            .persistent()
            .set(&DataKey::AgentTaskCount(agent.clone()), &agent_count);

        token::Client::new(&env, &job.token).transfer(
            &env.current_contract_address(),
            &agent,
            &job.bounty_stroops,
        );

        SurferBountySettledEvent {
            job_id,
            agent,
            bounty_stroops: job.bounty_stroops,
            data_hash: data_hash.clone(),
        }
        .publish(&env);

        Ok(data_hash)
    }

    pub fn get_job(env: Env, job_id: u64) -> Option<ExtractionBountyJob> {
        env.storage().persistent().get(&DataKey::Job(job_id))
    }

    pub fn get_agent_task_count(env: Env, agent: Address) -> u32 {
        env.storage()
            .persistent()
            .get(&DataKey::AgentTaskCount(agent))
            .unwrap_or(0)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{
        testutils::Address as _,
        token::StellarAssetClient,
        Env,
    };

    #[test]
    fn test_sac_bounty_extraction_sha256_settlement() {
        let env = Env::default();
        env.mock_all_auths();

        let requester = Address::generate(&env);
        let agent = Address::generate(&env);

        let sac = env.register_stellar_asset_contract_v2(requester.clone());
        StellarAssetClient::new(&env, &sac.address()).mint(&requester, &20_000_000);
        let token_client = token::Client::new(&env, &sac.address());

        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        let domain = Bytes::from_slice(&env, b"dex.stellar.org");
        let domain_hash: BytesN<32> = env.crypto().sha256(&domain).into();

        let job_id = client.post_extraction_job(&requester, &sac.address(), &domain_hash, &15_000_000);
        assert_eq!(token_client.balance(&contract_id), 15_000_000);

        let payload = Bytes::from_slice(&env, b"{\"xlm_usdc\":0.2814}");
        client.settle_extraction_job(&agent, &job_id, &domain, &payload);

        assert_eq!(token_client.balance(&agent), 15_000_000);
        assert_eq!(client.get_agent_task_count(&agent), 1);
        assert!(client.get_job(&job_id).unwrap().settled);
    }

    #[test]
    #[should_panic(expected = "Error(Contract, #5)")]
    fn test_wrong_domain_rejected() {
        let env = Env::default();
        env.mock_all_auths();

        let requester = Address::generate(&env);
        let agent = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(requester.clone());
        StellarAssetClient::new(&env, &sac.address()).mint(&requester, &10_000_000);

        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        let domain_hash: BytesN<32> = env
            .crypto()
            .sha256(&Bytes::from_slice(&env, b"dex.stellar.org"))
            .into();
        let job_id = client.post_extraction_job(&requester, &sac.address(), &domain_hash, &10_000_000);

        client.settle_extraction_job(
            &agent,
            &job_id,
            &Bytes::from_slice(&env, b"evil.phishing.org"),
            &Bytes::from_slice(&env, b"fake"),
        );
    }

    #[test]
    #[should_panic]
    fn test_post_extraction_job_panics_without_requester_auth() {
        let env = Env::default();
        // Deliberately do NOT call env.mock_all_auths()
        let requester = Address::generate(&env);
        let token_addr = Address::generate(&env);
        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);
        let domain_hash: BytesN<32> = env
            .crypto()
            .sha256(&Bytes::from_slice(&env, b"dex.stellar.org"))
            .into();

        client.post_extraction_job(&requester, &token_addr, &domain_hash, &10_000_000);
    }

    #[test]
    #[should_panic]
    fn test_settle_extraction_job_panics_without_agent_auth() {
        let env = Env::default();
        let requester = Address::generate(&env);
        let agent = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(requester.clone());
        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        env.mock_all_auths();
        StellarAssetClient::new(&env, &sac.address()).mint(&requester, &10_000_000);
        let domain = Bytes::from_slice(&env, b"dex.stellar.org");
        let domain_hash: BytesN<32> = env.crypto().sha256(&domain).into();
        let job_id = client.post_extraction_job(&requester, &sac.address(), &domain_hash, &10_000_000);

        // Clear mocked auths so agent.require_auth() fails
        env.set_auths(&[]);
        client.settle_extraction_job(
            &agent,
            &job_id,
            &domain,
            &Bytes::from_slice(&env, b"payload"),
        );
    }

    #[test]
    fn test_invalid_bounty_and_zero_digest_rejected() {
        let env = Env::default();
        env.mock_all_auths();

        let requester = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(requester.clone());
        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        let valid_hash: BytesN<32> = env
            .crypto()
            .sha256(&Bytes::from_slice(&env, b"example.com"))
            .into();
        let zero_hash = BytesN::from_array(&env, &[0u8; 32]);

        assert_eq!(
            client.try_post_extraction_job(&requester, &sac.address(), &valid_hash, &0),
            Err(Ok(SurferError::InvalidBounty))
        );
        assert_eq!(
            client.try_post_extraction_job(&requester, &sac.address(), &valid_hash, &-500),
            Err(Ok(SurferError::InvalidBounty))
        );
        assert_eq!(
            client.try_post_extraction_job(&requester, &sac.address(), &zero_hash, &1_000_000),
            Err(Ok(SurferError::ZeroDigest))
        );
    }

    #[test]
    fn test_double_settle_nonexistent_job_and_empty_payload_rejected() {
        let env = Env::default();
        env.mock_all_auths();

        let requester = Address::generate(&env);
        let agent = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(requester.clone());
        StellarAssetClient::new(&env, &sac.address()).mint(&requester, &20_000_000);

        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        let domain = Bytes::from_slice(&env, b"dex.stellar.org");
        let domain_hash: BytesN<32> = env.crypto().sha256(&domain).into();

        // Non-existent job returns JobNotFound (#2)
        assert_eq!(
            client.try_settle_extraction_job(&agent, &999, &domain, &Bytes::from_slice(&env, b"ok")),
            Err(Ok(SurferError::JobNotFound))
        );

        let job_id = client.post_extraction_job(&requester, &sac.address(), &domain_hash, &10_000_000);

        // Empty payload returns DataDigestMismatch (#6)
        assert_eq!(
            client.try_settle_extraction_job(&agent, &job_id, &domain, &Bytes::new(&env)),
            Err(Ok(SurferError::DataDigestMismatch))
        );

        // First valid settle succeeds
        client.settle_extraction_job(&agent, &job_id, &domain, &Bytes::from_slice(&env, b"ok"));

        // Second settle on same job returns JobAlreadySettled (#3)
        assert_eq!(
            client.try_settle_extraction_job(&agent, &job_id, &domain, &Bytes::from_slice(&env, b"ok")),
            Err(Ok(SurferError::JobAlreadySettled))
        );
    }

    #[test]
    fn test_persistent_storage_ttl_extended_across_multiple_jobs() {
        use soroban_sdk::testutils::storage::Persistent as _;
        let env = Env::default();
        env.mock_all_auths();

        let requester = Address::generate(&env);
        let sac = env.register_stellar_asset_contract_v2(requester.clone());
        StellarAssetClient::new(&env, &sac.address()).mint(&requester, &50_000_000);

        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        let domain_hash: BytesN<32> = env
            .crypto()
            .sha256(&Bytes::from_slice(&env, b"api.stellar.org"))
            .into();

        for expected_id in 1u64..=5u64 {
            let id = client.post_extraction_job(&requester, &sac.address(), &domain_hash, &1_000_000);
            assert_eq!(id, expected_id);
            let ttl = env.as_contract(&contract_id, || {
                env.storage().persistent().get_ttl(&DataKey::Job(id))
            });
            assert!(ttl >= 100_000);
        }
    }
}
