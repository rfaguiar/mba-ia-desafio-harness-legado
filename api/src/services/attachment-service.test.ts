import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BusinessError } from '../domain/errors'
import type { CurrentUser } from '../domain/ticket'
import type { AttachmentRepository } from '../repositories/attachment-repository'
import { AttachmentService } from './attachment-service'

const owner: CurrentUser = { id: 'c1', role: 'customer' }
const otherCustomer: CurrentUser = { id: 'c2', role: 'customer' }

const tickets = {
  async getById(user: CurrentUser, id: string) {
    if (id !== 't1' || user.id !== owner.id) throw new BusinessError('not_found', 'Chamado não encontrado')
  },
}

const stored = {
  id: 'att1',
  ticketId: 't1',
  uploaderId: 'c1',
  originalName: 'nota.txt',
  storedName: 'guardado.txt',
  mimeType: 'text/plain',
  sizeBytes: 5,
  createdAt: new Date(),
}

const attachments: AttachmentRepository = {
  create: async (data) => ({ id: 'att1', createdAt: new Date(), ...data }),
  findById: async (id) => (id === stored.id ? stored : null),
}

function textFile(size = 5) {
  return { size, mimetype: 'text/plain', originalname: 'nota.txt', buffer: Buffer.from('texto') }
}

describe('AttachmentService', () => {
  let uploadDir: string
  let service: AttachmentService

  beforeAll(() => {
    uploadDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'balcao-anexos-')), 'uploads')
    service = new AttachmentService(attachments, tickets, uploadDir)
  })

  afterAll(() => {
    fs.rmSync(path.dirname(uploadDir), { recursive: true })
  })

  it('exige arquivo', async () => {
    await expect(service.upload(owner, 't1', undefined)).rejects.toMatchObject({ code: 'validation_error' })
  })

  it('recusa arquivo maior que 5 MB', async () => {
    await expect(service.upload(owner, 't1', textFile(5 * 1024 * 1024 + 1))).rejects.toMatchObject({
      code: 'file_too_large',
    })
  })

  it('recusa tipo não suportado', async () => {
    const gif = { ...textFile(), mimetype: 'image/gif', originalname: 'a.gif' }
    await expect(service.upload(owner, 't1', gif)).rejects.toMatchObject({ code: 'unsupported_type' })
  })

  it('não deixa outro cliente enviar, e confere isso antes do arquivo', async () => {
    await expect(service.upload(otherCustomer, 't1', undefined)).rejects.toMatchObject({ code: 'not_found' })
  })

  it('guarda o arquivo na pasta recebida, com outro nome e a mesma extensão', async () => {
    const attachment = await service.upload(owner, 't1', textFile())
    expect(attachment).toMatchObject({
      ticketId: 't1',
      uploaderId: 'c1',
      originalName: 'nota.txt',
      mimeType: 'text/plain',
      sizeBytes: 5,
    })
    expect(attachment.storedName).toMatch(/^[0-9a-f-]{36}\.txt$/)
    expect(fs.readFileSync(path.join(uploadDir, attachment.storedName), 'utf8')).toBe('texto')
  })

  it('devolve o registro e o caminho do arquivo a quem vê o chamado', async () => {
    expect(await service.getForDownload(owner, 'att1')).toEqual({
      attachment: stored,
      filePath: path.join(uploadDir, 'guardado.txt'),
    })
  })

  it('qualquer falha ao conferir o chamado vira 404 de anexo', async () => {
    const notFound = { code: 'not_found', message: 'Anexo não encontrado' }
    await expect(service.getForDownload(owner, 'outro')).rejects.toMatchObject(notFound)
    await expect(service.getForDownload(otherCustomer, 'att1')).rejects.toMatchObject(notFound)

    const broken = { getById: () => Promise.reject(new Error('banco fora')) }
    const unavailable = new AttachmentService(attachments, broken, uploadDir)
    await expect(unavailable.getForDownload(owner, 'att1')).rejects.toMatchObject(notFound)
  })
})
