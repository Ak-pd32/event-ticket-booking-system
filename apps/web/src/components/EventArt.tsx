export function EventArt({ category, name }: { category: string; name: string }) {
  const tones = ['sage', 'lavender', 'apricot', 'sky'];
  const tone =
    tones[Array.from(category).reduce((sum, char) => sum + char.charCodeAt(0), 0) % tones.length];
  return (
    <div className={`event-art ${tone}`} aria-hidden="true">
      <span className="art-label">{category}</span>
      <span className="art-type">{name.split(' ').slice(0, 2).join('\n')}</span>
      <i className="art-ring" />
      <i className="art-disc" />
      <span className="art-caption">BE PART OF IT.</span>
    </div>
  );
}
