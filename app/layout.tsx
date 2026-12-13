import './globals.css';

export const metadata = { title: 'CoachingDesk', description: 'Coaching institute management' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
