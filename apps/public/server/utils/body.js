import { ServiceError } from '@asterwell/contracts'

export function readHospitalBody(event, limit = 16_384) {
  const request = event.node.req
  if (Number(request.headers['content-length']) > limit) {
    request.resume()
    throw new ServiceError(413, 'Request is too large.')
  }
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    const cleanup = () => {
      request.off('data', onData)
      request.off('end', onEnd)
      request.off('error', onError)
      request.off('aborted', onAborted)
    }
    const fail = error => {
      cleanup()
      chunks.length = 0
      request.resume()
      reject(error)
    }
    const onData = chunk => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > limit) { fail(new ServiceError(413, 'Request is too large.')); return }
      chunks.push(buffer)
    }
    const onError = () => fail(new ServiceError(400, 'The request could not be read.'))
    const onAborted = () => fail(new ServiceError(400, 'The request was interrupted.'))
    const onEnd = () => {
      cleanup()
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('Invalid object')
        resolve(body)
      } catch { reject(new ServiceError(400, 'A valid JSON object is required.')) }
    }
    request.on('data', onData)
    request.once('end', onEnd)
    request.once('error', onError)
    request.once('aborted', onAborted)
  })
}