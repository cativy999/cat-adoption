import Header from "@/components/Header";

export const metadata = { title: "Privacy · Foster to Forever" };

export default function Privacy() {
  const h = { fontSize: 18, fontWeight: 700, marginTop: 28 };
  const p = { fontSize: 15, lineHeight: 1.6, marginTop: 8 };
  return (
    <main>
      <Header back="/" line />
      <div className="narrow" style={{ maxWidth: 640, paddingTop: 24, paddingBottom: 64 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700 }}>Privacy</h1>
        <p style={p}>Foster to Forever is run by volunteers who foster cats and dogs and bring them to adoption events. This page explains what we keep when you use this website.</p>
        <h2 style={h}>What we collect</h2>
        <p style={p}>When you log in with Google or an email link, we keep your email address, and from Google your name and profile photo. You can change your name and photo on your profile page. Fosters may also add a phone number so people can text them about an animal.</p>
        <p style={p}>We also keep what you post: comments, and for fosters, animal details, photos and short videos.</p>
        <p style={p}>If you apply to foster, we keep the name, phone number, city and answers you give us. Tell our foster coordinator anytime if you want to change them or come off the list.</p>
        <h2 style={h}>How we use it</h2>
        <p style={p}>Only to run this website: to show who wrote a comment, to email you when someone comments on your animal or replies to you, and to let people who are logged in contact a foster about an animal, and to match people who want to foster with an animal. We don&apos;t sell your information or use it for ads.</p>
        <h2 style={h}>Who can see it</h2>
        <p style={p}>Your name and photo appear next to your comments. A foster&apos;s email and phone are shown only to people who are logged in. Your email is never shown publicly unless you are a foster.</p>
        <p style={p}>If you apply to foster, only our admins and our foster coordinator can see your application. We send the coordinator a private link to it.</p>
        <h2 style={h}>Where it&apos;s stored</h2>
        <p style={p}>Accounts, animals, photos and videos are stored with Supabase. The website is hosted on Vercel.</p>
        <h2 style={h}>Deleting your account</h2>
        <p style={p}>Ask any of our fosters at an adoption event, or leave a comment asking us to contact you, and we&apos;ll delete your account and everything you posted.</p>
      </div>
    </main>
  );
}
