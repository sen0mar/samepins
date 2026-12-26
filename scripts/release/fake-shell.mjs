/** For tests. Records every command; `answers` holds what a command prints, or the error it stops with. */
export function fakeShell(answers = {}) {
  const commands = [];

  const run = (command, args) => {
    const line = [command, ...args].join(' ');
    commands.push(line);
    const answer = Object.entries(answers).find(([start]) => line.startsWith(start))?.[1] ?? '';
    if (answer instanceof Error) throw answer;

    return answer;
  };

  return { commands, run };
}
