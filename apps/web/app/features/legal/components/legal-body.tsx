/**
 * A legal text as it is stored: blocks with an empty line between them. `## ` starts a heading,
 * `- ` a point of a list, and anything else is a paragraph.
 */
export function LegalBody({ body }: { body: string }) {
  return body.split(/\n{2,}/).map((block, index) => <Block key={index} text={block.trim()} />);
}

function Block({ text }: { text: string }) {
  if (text.startsWith('## ')) return <h2 className="mt-4 text-xl">{text.slice(3)}</h2>;

  if (text.startsWith('- ')) {
    return (
      <ul className="flex list-disc flex-col gap-2 pl-6">
        {text.split('\n').map((point) => (
          <li key={point}>{point.replace(/^- /, '')}</li>
        ))}
      </ul>
    );
  }

  return <p>{text}</p>;
}
