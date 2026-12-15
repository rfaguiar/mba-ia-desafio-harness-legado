// Endereços que só os testes usam. Ficam em config/ porque a G11 só aceita endereço escrito à mão aqui.

/** Host em que o servidor de teste atende. */
export const TEST_SERVER_HOST = '127.0.0.1'

/** URL de banco dos testes que não chegam a consultar o banco. */
export const TEST_DATABASE_URL = 'postgresql://localhost:5432/balcao'

/** URL de banco que não responde: quem consulta o banco recebe erro. */
export const UNREACHABLE_DATABASE_URL = 'postgresql://balcao:balcao@127.0.0.1:1/balcao'

/** Origem de front informada em WEB_ORIGIN nos testes. */
export const TEST_WEB_ORIGIN = 'http://localhost:5199'

/** Origem de front que a API aceita quando WEB_ORIGIN não é informada. */
export const DEFAULT_WEB_ORIGIN = 'http://localhost:5173'
