export const USERS = [
  {
    key: 'admin',
    email: 'demo.admin@sahayog-demo.example',
    name: 'Demo Admin',
    role: 'ADMIN',
    modules: ['BLOODLINE', 'WINTER'],
  },
  {
    key: 'coordBlood',
    email: 'demo.coord.bloodline@sahayog-demo.example',
    name: 'Vidhan',
    role: 'COORDINATOR',
    modules: ['BLOODLINE'],
  },
  {
    key: 'coordWinter',
    email: 'demo.coord.winter@sahayog-demo.example',
    name: 'Sai Prasad',
    role: 'COORDINATOR',
    modules: ['WINTER'],
  },
  {
    key: 'vol1',
    email: 'demo.volunteer1@sahayog-demo.example',
    name: 'Amit',
    role: 'VOLUNTEER',
    modules: ['BLOODLINE', 'WINTER'],
  },
  {
    key: 'vol2',
    email: 'demo.volunteer2@sahayog-demo.example',
    name: 'Dinesh',
    role: 'VOLUNTEER',
    modules: ['BLOODLINE'],
  },
  {
    key: 'vol3',
    email: 'demo.volunteer3@sahayog-demo.example',
    name: 'Indu',
    role: 'VOLUNTEER',
    modules: ['BLOODLINE', 'WINTER'],
  },
  {
    key: 'coordBoth',
    email: 'demo.coord.both@sahayog-demo.example',
    name: 'Yuvraj',
    role: 'COORDINATOR',
    modules: ['BLOODLINE', 'WINTER'],
  },
  {
    key: 'coordBlood2',
    email: 'demo.coord.bloodline2@sahayog-demo.example',
    name: 'Yash',
    role: 'COORDINATOR',
    modules: ['BLOODLINE'],
  },
  {
    key: 'vol4',
    email: 'demo.volunteer4@sahayog-demo.example',
    name: 'Rohit',
    role: 'VOLUNTEER',
    modules: ['WINTER'],
  },
  {
    key: 'vol5',
    email: 'demo.volunteer5@sahayog-demo.example',
    name: 'Mayank',
    role: 'VOLUNTEER',
    modules: ['BLOODLINE', 'WINTER'],
  },
] as const;

export function checkFixture(key: string, profile: any) {
  const fixture = USERS.find((u) => u.key === key);
  if (!fixture || !profile?.sub || profile.email !== fixture.email || profile.role !== fixture.role)
    throw new Error('Expected an enrolled synthetic demo identity');
}
