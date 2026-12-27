import { cn } from '@/lib/utils'
import type { Cover } from '../reel/cover'
import type { Picture } from '../reel/format'

/**
 * The cover in the look of The Pioneer: a face or thing above, the headline on purple below.
 * Drawn at 9:16. The profile page only shows the middle 3:4, so everything important is in there.
 * Sizes are in cqw, percent of the width, so it looks the same at any size.
 */
export function ReelCover(props: { cover: Cover; pictures: Picture[]; crop?: '9:16' | '3:4' }) {
  const { cover, pictures, crop = '9:16' } = props
  const { headline, keyword } = cover
  const picture = pictures.find(({ id }) => id === cover.picture?.id)
  const { x, y } = cover.picture?.focus ?? { x: 50, y: 40 }
  const index = keyword ? headline.indexOf(keyword) : -1
  const size = sizeFor(headline)

  return (
    <div
      className={cn(
        '@container relative w-full overflow-hidden bg-[#2c0066]',
        crop === '3:4' ? 'aspect-[3/4]' : 'aspect-[9/16]',
      )}
    >
      <div className="absolute inset-x-0 top-1/2 h-[177.78cqw] -translate-y-1/2 bg-linear-to-b from-[#6622c3] to-[#2c0066]">
        <div className="absolute top-[88cqw] left-[-20cqw] size-[140cqw] rounded-full bg-[#852dff]/35" />
        {picture && (
          <>
            <img
              src={picture.url}
              alt=""
              className="absolute inset-x-0 top-0 h-[112cqw] w-full object-cover"
              style={{ objectPosition: `${x}% ${y}%` }}
            />
            <div className="absolute inset-x-0 top-[52cqw] h-[61cqw] bg-linear-to-b from-transparent to-[#5a1bb5] to-90%" />
          </>
        )}
        <p
          lang="de"
          className={cn(
            'absolute inset-x-[7cqw] flex flex-col justify-center text-center leading-[1.12] font-semibold text-balance text-white',
            picture ? 'top-[92cqw] h-[58cqw]' : 'top-[34cqw] h-[110cqw]',
          )}
          style={{ fontFamily: "'Outfit Variable', sans-serif", fontSize: `${size}cqw` }}
        >
          {index < 0 ? (
            <span>{headline}</span>
          ) : (
            <span>
              {headline.slice(0, index)}
              <em
                className="font-bold italic"
                style={{ fontFamily: "'Source Serif 4 Variable', serif", fontSize: '1.15em' }}
              >
                {keyword}
              </em>
              {headline.slice(index + keyword!.length)}
            </span>
          )}
        </p>
        {picture?.credit && (
          <p className="absolute top-[26cqw] right-[2cqw] rotate-180 text-[2.4cqw] text-white/80 [writing-mode:vertical-rl]">
            © {picture.credit}
          </p>
        )}
      </div>
    </div>
  )
}

/** As large as fits: the longest word must stay on one line, and all lines above the lower crop. */
function sizeFor(headline: string) {
  const { length } = headline
  const byLength = length <= 25 ? 13 : length <= 40 ? 11 : length <= 60 ? 10 : length <= 90 ? 8.6 : 7
  const longest = Math.max(1, ...headline.split(/[\s-]+/).map((word) => word.length))
  return Math.min(byLength, 84 / (longest * 0.56))
}
