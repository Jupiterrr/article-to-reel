/** The part of S3 this app needs. Cloudflare R2 or AWS can take the place of the fake client. */
export interface S3Client {
  putObject(object: { key: string; body: string | Uint8Array }): Promise<void>
  /** Null if there is no such object. */
  getObject(key: string): Promise<Uint8Array<ArrayBuffer> | null>
  /** Does nothing if there is no such object. */
  deleteObject(key: string): Promise<void>
  /** All keys that start with the prefix, sorted. */
  listObjects(prefix: string): Promise<string[]>
}
