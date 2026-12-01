/**
 * Swing videos waiting to upload, kept on the phone until the server has them.
 *
 * - A recorded clip is moved out of the camera's cache (which iOS may empty) into the app's
 *   Documents folder as soon as the golfer keeps it.
 * - Once its shot is logged, the clip goes on a queue saved in a file, so it survives the
 *   app closing, a sign-out, or no signal on the course. The app retries the queue (see
 *   app-state) and only deletes the clip after the server has it.
 */
import { Directory, File, Paths } from 'expo-file-system'

export type QueuedVideo = {
  userId: string
  roundId: string
  holeNumber: number
  shotId: string
  /** file:// in the app's Documents folder */
  uri: string
  tries: number
}

const folder = () => new Directory(Paths.document, 'swing-videos')
const queueFile = () => new File(Paths.document, 'video-uploads.json')

/** Moves a just-recorded clip somewhere iOS won't clear. Returns its new file:// URI. */
export async function keepClip(uri: string): Promise<string> {
  try {
    const dir = folder()
    dir.create({ intermediates: true, idempotent: true })
    const from = new File(uri)
    const to = new File(dir, `${Date.now()}-${from.name}`)
    await from.move(to)
    return to.uri
  } catch {
    // Not fatal: the clip still plays and uploads from where the camera put it
    return uri
  }
}

export function deleteClip(uri: string) {
  try {
    const f = new File(uri)
    if (f.exists) f.delete()
  } catch {
    // ignore
  }
}

export async function loadQueue(): Promise<QueuedVideo[]> {
  try {
    const f = queueFile()
    if (!f.exists) return []
    const list = JSON.parse(await f.text()) as QueuedVideo[]
    // A clip whose file is gone can never upload
    return Array.isArray(list) ? list.filter((v) => new File(v.uri).exists) : []
  } catch {
    return []
  }
}

export async function saveQueue(list: QueuedVideo[]) {
  try {
    const f = queueFile()
    if (!f.exists) f.create()
    await f.write(JSON.stringify(list))
  } catch {
    // The in-memory queue still uploads while the app stays open
  }
}
