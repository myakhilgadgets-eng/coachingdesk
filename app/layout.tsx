import './globals.css';
import Link from 'next/link';
export const metadata={title:'CoachingDesk',description:'Coaching institute management'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang='en'><body><aside className='side'><div className='logo'>▣ Coaching<span>Desk</span></div><p>WORKSPACE</p><Link href='/dashboard'>▦ Overview</Link><Link href='/students'>♙ Students</Link><Link href='/enquiries'>＋ Enquiries</Link><Link href='/attendance'>✓ Attendance</Link><Link href='/fees'>₹ Fees & payments</Link><p>MANAGE</p><Link href='/courses'>▤ Courses & batches</Link><Link href='/settings'>⚙ Settings</Link><div className='profile'>AK　 Admin User<br/><small>Institute owner</small></div></aside><main className='main'>{children}</main></body></html>}
