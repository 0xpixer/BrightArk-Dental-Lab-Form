// Shared by the JS parser tests and the SQL back-fill test (migration 0042), so both follow the same rules.
export const NAME_CASES: [string, string | null, string | null, string][] = [
  // input, prefix, first, last
  ['Dr Loke', 'Dr', null, 'Loke'],
  ['Dr. Andi Wijaya', 'Dr', 'Andi', 'Wijaya'],
  ['drg. Putri Lestari', 'Dr', 'Putri', 'Lestari'],
  ['DR.Mei Ling Tan', 'Dr', 'Mei Ling', 'Tan'],
  ['  Prof   Somchai   Prasert ', 'Prof', 'Somchai', 'Prasert'],
  ['Mrs Lee', 'Mrs', null, 'Lee'],
  ['Ms. Anna Koh', 'Ms', 'Anna', 'Koh'],
  ['nurse Siti', 'Nurse', null, 'Siti'],
  ['Andi Wijaya', 'Dr', 'Andi', 'Wijaya'],
  ['Pua', 'Dr', null, 'Pua'],
  ['Drew Barry', 'Dr', 'Drew', 'Barry'],
  ['Mr', 'Dr', null, 'Mr'],
]
