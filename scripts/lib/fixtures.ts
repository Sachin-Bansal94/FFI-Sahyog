export const USERS = [
  { key: 'admin', email: 'demo.admin@sahayog-demo.example', name: 'Demo Admin', role: 'ADMIN', modules: ['BLOODLINE', 'WINTER'] },
  { key: 'coordBlood', email: 'demo.coord.bloodline@sahayog-demo.example', name: 'Meera Coordinator', role: 'COORDINATOR', modules: ['BLOODLINE'] },
  { key: 'coordWinter', email: 'demo.coord.winter@sahayog-demo.example', name: 'Kabir Coordinator', role: 'COORDINATOR', modules: ['WINTER'] },
  { key: 'vol1', email: 'demo.volunteer1@sahayog-demo.example', name: 'Aarav Volunteer', role: 'VOLUNTEER', modules: ['BLOODLINE', 'WINTER'] },
  { key: 'vol2', email: 'demo.volunteer2@sahayog-demo.example', name: 'Diya Volunteer', role: 'VOLUNTEER', modules: ['BLOODLINE'] },
  { key: 'vol3', email: 'demo.volunteer3@sahayog-demo.example', name: 'Ishaan Volunteer', role: 'VOLUNTEER', modules: ['BLOODLINE', 'WINTER'] },
] as const;

export function checkFixture(key:string, profile:any) {
  const fixture = USERS.find(u=>u.key===key);
  if(!fixture || !profile?.sub || profile.email!==fixture.email || profile.role!==fixture.role)
    throw new Error('Expected an enrolled synthetic demo identity');
}
