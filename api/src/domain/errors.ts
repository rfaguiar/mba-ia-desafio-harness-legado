export type BusinessErrorCode =
  | 'unauthorized'
  | 'invalid_credentials'
  | 'forbidden'
  | 'not_found'
  | 'email_taken'
  | 'invalid_transition'
  | 'file_too_large'
  | 'unsupported_type'
  | 'validation_error'

/** Uma regra do Balcão recusou o pedido. Quem recebe o erro decide como responder a ele. */
export class BusinessError extends Error {
  constructor(
    public code: BusinessErrorCode,
    message: string,
  ) {
    super(message)
  }
}
