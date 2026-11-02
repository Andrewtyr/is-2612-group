import { describe, expect, it } from 'vitest';
import { matchGradeStudent } from '../src/modules/grades/grade-student-match';

describe('grade preview student matching', () => {
  const students = [
    { id: '1', name: 'Крючков Даниил Сергеевич' },
    { id: '2', name: 'Тепляшина Таисия Сергеевна' },
    { id: '3', name: 'Тебенькова Софья Евгеньевна' },
  ];

  it('matches names that differ by established first-name spellings', () => {
    expect(matchGradeStudent('Крючков Данил Сергеевич', students)).toBe('1');
    expect(matchGradeStudent('Тепляшина Таисья Сергеевна', students)).toBe('2');
    expect(matchGradeStudent('Тебенькова София Евгеньевна', students)).toBe('3');
  });

  it('prefers an exact name and does not guess if an alias is ambiguous', () => {
    const both = [
      ...students,
      { id: '4', name: 'Крючков Данил Сергеевич' },
    ];
    expect(matchGradeStudent('Крючков Данил Сергеевич', both)).toBe('4');
    expect(matchGradeStudent('Крючков Даниил Сергеевич', both)).toBe('1');
    expect(matchGradeStudent('КРЮЧКОВ   ДАНИЛ   СЕРГЕЕВИЧ', students)).toBe(
      '1',
    );
  });

  it('leaves different or duplicate identities for manual review', () => {
    expect(matchGradeStudent('Крючков Данил Петрович', students)).toBeNull();
    expect(
      matchGradeStudent('Крючков Данил Сергеевич', [
        ...students,
        { id: '4', name: 'Крючков Даниил Сергеевич' },
      ]),
    ).toBeNull();
  });
});
