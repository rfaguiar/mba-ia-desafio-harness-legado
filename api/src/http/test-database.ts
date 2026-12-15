import { vi } from 'vitest'
import { TEST_DATABASE_URL } from '../config/test-hosts'

// O app lê a configuração ao ser carregado. Importado antes dele, este módulo informa o banco dos testes, que nenhum
// teste chega a consultar.
vi.stubEnv('DATABASE_URL', TEST_DATABASE_URL)
