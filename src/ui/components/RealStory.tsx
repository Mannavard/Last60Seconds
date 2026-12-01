import type { RealStory as Story } from '../../data/archive';

/** The true story behind an archive case — read only once it's solved. */
export function RealStory({ story }: { story: Story }) {
  return (
    <section class="real-story panel">
      <span class="real-story__kicker">НАСТОЯЩЕЕ ДЕЛО</span>
      <h2 class="real-story__title">{story.title}</h2>
      <p class="real-story__when">{story.when}</p>
      {story.story.map((line) => <p key={line}>{line}</p>)}
      <p class="real-story__note dim">В игре имена и места изменены.</p>
      <p class="real-story__sources dim">
        Источники:{' '}
        {story.sources.map((s, i) => (
          <span key={s.name}>
            {i > 0 ? ' · ' : ''}
            {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a> : s.name}
          </span>
        ))}
      </p>
    </section>
  );
}
