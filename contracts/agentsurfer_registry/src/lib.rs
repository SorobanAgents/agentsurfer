#![no_std]
use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, Address, BytesN, Env,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WebTaskAttestation {
    pub task_id: u64,
    pub agent: Address,
    pub target_domain_hash: BytesN<32>,
    pub data_hash: BytesN<32>,
    pub gas_saved_stroops: i128,
    pub verified_ledger: u32,
}

#[contracttype]
pub enum DataKey {
    Task(u64),
    TotalTasks,
    AgentTaskCount(Address),
}

#[contract]
pub struct AgentSurferRegistry;

#[contractimpl]
impl AgentSurferRegistry {
    /// Records an autonomous zero-API web task extraction on Soroban Protocol 30.
    pub fn record_attestation(
        env: Env,
        agent: Address,
        target_domain_hash: BytesN<32>,
        data_hash: BytesN<32>,
        gas_saved_stroops: i128,
    ) -> u64 {
        agent.require_auth();

        let current_ledger = env.ledger().sequence();
        let task_id: u64 = env
            .storage()
            .persistent()
            .get(&DataKey::TotalTasks)
            .unwrap_or(0u64)
            + 1;

        let record = WebTaskAttestation {
            task_id,
            agent: agent.clone(),
            target_domain_hash,
            data_hash,
            gas_saved_stroops,
            verified_ledger: current_ledger,
        };

        env.storage().persistent().set(&DataKey::Task(task_id), &record);
        env.storage().persistent().set(&DataKey::TotalTasks, &task_id);

        let agent_count: u32 = env
            .storage()
            .persistent()
            .get(&DataKey::AgentTaskCount(agent.clone()))
            .unwrap_or(0u32)
            + 1;
        env.storage()
            .persistent()
            .set(&DataKey::AgentTaskCount(agent.clone()), &agent_count);

        // Bump storage rent for 100,000 ledgers (~7 days on Stellar)
        env.storage().persistent().extend_ttl(
            &DataKey::Task(task_id),
            100_000,
            200_000,
        );

        task_id
    }

    /// Queries a verified web task attestation.
    pub fn get_attestation(env: Env, task_id: u64) -> Option<WebTaskAttestation> {
        env.storage().persistent().get(&DataKey::Task(task_id))
    }

    /// Queries total completed zero-API tasks for an agent.
    pub fn get_agent_task_count(env: Env, agent: Address) -> u32 {
        env.storage()
            .persistent()
            .get(&DataKey::AgentTaskCount(agent))
            .unwrap_or(0u32)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Env};

    #[test]
    fn test_web_task_attestation() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register(AgentSurferRegistry, ());
        let client = AgentSurferRegistryClient::new(&env, &contract_id);

        let agent = Address::generate(&env);
        let domain_hash = BytesN::from_array(&env, &[1u8; 32]);
        let data_hash = BytesN::from_array(&env, &[2u8; 32]);
        let gas_saved = 50_000_000i128; // 5 XLM saved vs Web2 API

        let task_id = client.record_attestation(&agent, &domain_hash, &data_hash, &gas_saved);
        assert_eq!(task_id, 1);

        let attestation = client.get_attestation(&task_id).unwrap();
        assert_eq!(attestation.agent, agent);
        assert_eq!(attestation.gas_saved_stroops, gas_saved);

        let count = client.get_agent_task_count(&agent);
        assert_eq!(count, 1);
    }
}
