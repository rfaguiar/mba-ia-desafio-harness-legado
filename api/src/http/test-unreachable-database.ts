import { vi } from 'vitest'
import { UNREACHABLE_DATABASE_URL } from '../config/test-hosts'

// O app lê a configuração ao ser carregado. Importado antes dele, este módulo informa um banco que não responde, e quem
// o consulta recebe erro.
vi.stubEnv('DATABASE_URL', UNREACHABLE_DATABASE_URL)
