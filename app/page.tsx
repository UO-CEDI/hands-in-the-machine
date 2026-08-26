import Link from "next/link";

export default function Home() {
  return <main className="route-picker"><div className="route-picker__mark">H/M</div><p>PUBLIC INTERACTION STUDY · 2026</p><h1>Hands in<br />the Machine</h1><div className="route-picker__links"><Link href="/display"><span>01</span><strong>Open display</strong><small>Large screen + camera</small></Link><Link href="/operator"><span>02</span><strong>Open operator</strong><small>Experience controller</small></Link></div></main>;
}
