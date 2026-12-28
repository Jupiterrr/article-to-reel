const letters: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
const MOST_LETTERS = 50

/** A title as part of a file name: "Höchste Zeit für …" becomes "hoechste-zeit-fuer". */
export function slug(text: string) {
  const plain = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[äöüß]/g, (letter) => letters[letter])
    .normalize('NFKD')
    .replace(/\p{M}/gu, '') // é becomes e
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  if (plain.length <= MOST_LETTERS) return plain || 'untitled'
  // Cut between two words, unless the first word is that long.
  const end = plain.lastIndexOf('-', MOST_LETTERS)
  return plain.slice(0, end > 0 ? end : MOST_LETTERS)
}

/**
 * The name of an import, for example "alarmstufe-rot_2026-12-26_21-40_3fa9c1". The same article
 * can be imported many times: the time tells the imports apart and the ending makes them unique.
 */
export function importName(title: string, date: Date) {
  const two = (number: number) => String(number).padStart(2, '0')
  const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-')
  const time = `${two(date.getHours())}-${two(date.getMinutes())}`
  return `${slug(title)}_${day}_${time}_${shortId().slice(0, 6)}`
}

/** Short enough for a folder name and an address, for example "3fa9c1d27b". */
export const shortId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 10)
