import { Link } from "wouter";
import { AppShell } from "./Home";

/**
 * Trust pages. Content describes what the code actually does today
 * Manus OAuth identity; Paystack payments only where enabled; no ads.
 * The contact address is a clearly-marked placeholder — delight must
 * replace it with a real monitored address before public launch.
 */
export const CONTACT_PLACEHOLDER = "contact@blossombooks.example";

function LegalLayout({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <AppShell>
      <main className="container page-main legal-page">
        <p className="eyebrow eyebrow-coral">Blossom Books</p>
        <h1>{title}</h1>
        <p className="legal-intro">{intro}</p>
        <p className="legal-updated">Last updated: 23 December 2026</p>
        <div className="legal-body">{children}</div>
        <nav className="legal-links" aria-label="Policies">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/copyright">Copyright &amp; Takedown</Link>
          <Link href="/community-guidelines">Community Guidelines</Link>
          <Link href="/delete-account">Delete your account</Link>
        </nav>
      </main>
    </AppShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      intro="Blossom Books is a community where Christian writers publish books and reflections, hosted by Blossom. This policy explains what personal data the service stores and why."
    >
      <h2>Who we are</h2>
      <p>
        Blossom Books is hosted by Blossom. For privacy questions, contact the
        Blossom Books team at {CONTACT_PLACEHOLDER} (placeholder address to be
        replaced before public launch).
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Sign-in identity.</strong> Signing in uses Manus OAuth. We
          receive and store an account identifier, your name, email address and
          sign-in method from that provider. We never see or store your
          password.
        </li>
        <li>
          <strong>Profile.</strong> Display name, bio, location, website,
          profile visibility (public/private) and notification preference — only
          what you choose to add.
        </li>
        <li>
          <strong>Your content.</strong> Books, chapters, cover images, journals
          and announcements you create, including drafts.
        </li>
        <li>
          <strong>Reading activity.</strong> Books you save and your reading
          progress (chapter and percentage), so your library works across
          sessions.
        </li>
        <li>
          <strong>Community activity.</strong> Follows, blocks, comments and
          reviews (which are moderated before appearing), reports you submit,
          and in-app notifications.
        </li>
        <li>
          <strong>Session cookie.</strong> A single secure cookie keeps you
          signed in. Signing out revokes the session on all devices.
        </li>
      </ul>
      <h2>What we do not do</h2>
      <p>
        Blossom Books does not run third-party advertising, does not sell
        personal data, and runs no analytics unless it is explicitly enabled
        by the operator. Some books may be priced by their writers; where
        payments are enabled, checkout is handled by Paystack (we never see
        or store your card details) and we keep an order record — book,
        amount, status and payment reference — so your library access can be
        honoured and supported. Where payments are not enabled, priced books
        cannot be bought and the site says so. The email
        notification preference in settings is stored, but notification emails
        are not currently sent; notifications appear in the app.
      </p>
      <h2>How data is used</h2>
      <p>
        Data is used to run the service: showing your profile and content
        according to your visibility choice, personalising your library and
        feed, notifying followers about new publications, and moderating content
        (including keeping a moderation audit log and reviewing reports).
        Private profiles and blocked accounts are hidden from other readers as
        described in the app.
      </p>
      <h2>Sharing</h2>
      <p>
        Public content (published books, journals, public profiles, approved
        comments and reviews) is visible to other readers. We share data with
        the infrastructure providers needed to host the service (sign-in,
        database and file storage) and only as required by law. We do not sell
        or rent personal data.
      </p>
      <h2>Deleting your account</h2>
      <p>
        You can permanently delete your account and associated data at any time
        from Profile → Settings, or read the{" "}
        <Link href="/delete-account">account deletion page</Link>. Deletion
        removes your profile, content, reading activity and community activity.
        A one-way tombstone of the sign-in identifier is retained solely so a
        deleted account cannot be silently re-created by an old session; it
        contains no profile or content data.
      </p>
      <h2>Your choices</h2>
      <p>
        You can edit your profile, switch it to private, block other writers,
        and delete your account from within the app. For access, correction or
        other privacy requests, contact the Blossom Books team at{" "}
        {CONTACT_PLACEHOLDER}.
      </p>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Use"
      intro="These terms govern your use of Blossom Books, a community where Christian writers publish, hosted by Blossom. By using the service you agree to them and to the Community Guidelines."
    >
      <h2>The service</h2>
      <p>
        Blossom Books lets readers discover and read books and reflections, and
        lets writers publish their own work to the community. Most books are
        free; a writer may price a book, in which case a free preview remains
        open and the full book unlocks after purchase where payments are
        enabled. Buying a book grants you personal reading access (including
        a plain-text download for your own use); it does not transfer
        copyright, and you may not redistribute the text.
      </p>
      <h2>Your account</h2>
      <p>
        You sign in through Manus OAuth and are responsible for activity under
        your account. Keep your sign-in provider account secure and tell us
        promptly about unauthorised use. You may delete your account at any time
        (see the <Link href="/delete-account">deletion page</Link>).
      </p>
      <h2>Your content</h2>
      <p>
        You keep ownership of the books, journals and other content you publish.
        By publishing, you give Blossom Books a non-exclusive licence to host,
        display and distribute that content within the service so readers can
        find and read it. Only publish work you have the right to share; see our{" "}
        <Link href="/copyright">Copyright Policy</Link>.
      </p>
      <h2>Acceptable use</h2>
      <p>
        Follow the{" "}
        <Link href="/community-guidelines">Community Guidelines</Link>. In
        particular: no harassment, hate, threats, spam, plagiarism, or unlawful
        content. Comments and reviews are moderated before they appear; books
        are reviewed before publication. We may hide or remove content, and
        restrict or remove accounts, that break these terms. Readers can report
        content and block other writers in the app.
      </p>
      <h2>Availability and changes</h2>
      <p>
        The service is provided as-is and may change or be unavailable from time
        to time. We may update these terms; material changes will be announced
        in the app or on this page with a new date above.
      </p>
      <h2>Liability</h2>
      <p>
        To the extent permitted by law, Blossom Books is not liable for indirect
        or consequential loss arising from use of the service, and nothing in
        these terms limits liability that cannot legally be limited.
      </p>
      <h2>Contact</h2>
      <p>
        Questions about these terms: contact the Blossom Books team at{" "}
        {CONTACT_PLACEHOLDER} (placeholder address to be replaced before public
        launch).
      </p>
    </LegalLayout>
  );
}

export function CopyrightPage() {
  return (
    <LegalLayout
      title="Copyright & Takedown Policy"
      intro="Writers keep ownership of their work on Blossom Books. This page explains how to report content you believe infringes your copyright, and how writers can respond."
    >
      <h2>Ownership</h2>
      <p>
        Books, journals and cover images belong to their authors. Publishing on
        Blossom Books grants the service a licence to display the work to
        readers; it does not transfer ownership. Do not copy or redistribute
        another writer's work without their permission.
      </p>
      <h2>Reporting infringement (takedown notice)</h2>
      <p>
        If you believe content on Blossom Books infringes your copyright, send a
        notice to the Blossom Books team at {CONTACT_PLACEHOLDER} (placeholder
        address to be replaced with a monitored copyright contact before public
        launch). Include:
      </p>
      <ul>
        <li>your name and contact details;</li>
        <li>
          identification of the copyrighted work you say has been infringed;
        </li>
        <li>the URL or exact location of the material on Blossom Books;</li>
        <li>
          a statement that you have a good-faith belief the use is not
          authorised by the copyright owner, its agent, or the law;
        </li>
        <li>
          a statement that the information in your notice is accurate and, under
          penalty of perjury, that you are the owner or authorised to act for
          the owner;
        </li>
        <li>your physical or electronic signature.</li>
      </ul>
      <p>
        You can also report content in the app (choose the “copyright” reason),
        but a formal notice with the details above helps us act quickly. We
        review notices, may remove or disable access to the material, and will
        notify the writer who published it.
      </p>
      <h2>Counter-notice</h2>
      <p>
        If your content was removed and you believe it was a mistake or you have
        the right to publish it, reply to the removal notice or contact{" "}
        {CONTACT_PLACEHOLDER} with your contact details, identification of the
        removed material and its former location, a statement under penalty of
        perjury that you have a good-faith belief it was removed by mistake or
        misidentification, and your signature. We may restore the material
        unless the reporting party takes legal action.
      </p>
      <h2>Repeat infringers</h2>
      <p>
        Accounts that repeatedly publish infringing material may be restricted
        or removed.
      </p>
    </LegalLayout>
  );
}
