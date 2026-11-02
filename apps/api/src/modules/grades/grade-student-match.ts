type Student = { id: string; name: string };

const firstNameAliases: Record<string, string> = {
  данил: 'даниил',
  даниил: 'даниил',
  таисья: 'таисия',
  таисия: 'таисия',
  софья: 'софия',
  софия: 'софия',
};

function parts(name: string) {
  return name
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/gu, 'е')
    .replace(/[^а-я]+/gu, ' ')
    .trim()
    .split(/\s+/u);
}

/** Return only unambiguous matches; grades must not be assigned by a loose guess. */
export function matchGradeStudent(
  sourceName: string,
  students: Student[],
): string | null {
  const source = parts(sourceName);
  const exact = students.filter(
    (student) => parts(student.name).join('') === source.join(''),
  );
  if (exact.length) return exact.length === 1 ? exact[0].id : null;
  if (source.length !== 3) return null;
  const sourceFirst = firstNameAliases[source[1]];
  if (!sourceFirst) return null;
  const aliases = students.filter((student) => {
    const candidate = parts(student.name);
    return (
      candidate.length === 3 &&
      candidate[0] === source[0] &&
      candidate[2] === source[2] &&
      firstNameAliases[candidate[1]] === sourceFirst
    );
  });
  return aliases.length === 1 ? aliases[0].id : null;
}
