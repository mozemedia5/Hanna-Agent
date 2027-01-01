import React, { type ReactNode } from "react";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";

export const LEGAL_EFFECTIVE_DATE = "January 1, 2027";
export const LEGAL_CONTACT_EMAIL = "support@hanna-agent.vercel.app";

function LegalShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="legal-page">
      <div className="page-container legal-container">
        <div className="page-header-top">
          <a className="back-button legal-back-link" href="/">
            <ArrowLeft size={16} />
            <span>Back to Hanna</span>
          </a>
          <nav className="legal-nav" aria-label="Legal documents">
            <a href="/privacy-policy">
              <ShieldCheck size={14} /> Privacy Policy
            </a>
            <a href="/terms">
              <FileText size={14} /> Terms &amp; Conditions
            </a>
          </nav>
        </div>

        <header className="legal-header">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="page-title">{title}</h1>
          <p className="legal-effective">
            Effective date: {LEGAL_EFFECTIVE_DATE} · Last updated:{" "}
            {LEGAL_EFFECTIVE_DATE}
          </p>
          <p className="page-description legal-intro">{intro}</p>
        </header>

        <div className="legal-body">{children}</div>

        <footer className="legal-footer">
          <p>
            Hanna Agent · Questions about this document? Contact us at{" "}
            <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
            .
          </p>
          <p className="legal-footer-links">
            <a href="/privacy-policy">Privacy Policy</a>
            <span aria-hidden="true"> · </span>
            <a href="/terms">Terms &amp; Conditions</a>
          </p>
        </footer>
      </div>
    </main>
  );
}

function Section({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="legal-section">
      <h2>
        {number}. {title}
      </h2>
      {children}
    </section>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalShell
      eyebrow="Privacy Policy"
      title="Privacy Policy"
      intro="This Privacy Policy explains what information Hanna collects when you use Hanna, how we use it, and the choices and controls you have. It includes a specific commitment about the connector and MCP tokens you provide to connect third-party services: those tokens are kept private, encrypted, and used only to act on the service you chose, at your instruction."
    >
      <Section number="1" title="Who we are and this policy">
        <p>
          Hanna is an AI workspace that helps you research, write, plan, and
          operate connected services (such as stores, calendars, email, and
          other tools you choose to connect) from one place. This policy
          applies to the Hanna web application and related services (the
          &ldquo;Service&rdquo;). References to &ldquo;Hanna&rdquo;,
          &ldquo;we&rdquo;, or &ldquo;us&rdquo; mean the operator of the Hanna
          Service.
        </p>
        <p>
          By creating an account or using the Service, you acknowledge this
          Privacy Policy. If you do not agree, please do not create an account
          or use the Service.
        </p>
      </Section>

      <Section number="2" title="Information we collect">
        <h3>Account information</h3>
        <p>
          When you sign in or create an account — by email, Google, Apple, or
          GitHub — we receive your name, email address, profile photo (if your
          sign-in provider sends one), and authentication details needed to
          keep you signed in. Passwords are handled by our authentication
          provider and are not stored by Hanna in plain text.
        </p>
        <h3>Workspace content you create</h3>
        <p>
          We store the content you create or upload in Hanna, such as chats,
          prompts, files, tasks, projects, profile details, custom
          instructions for Hanna, and settings preferences. This content is
          tied to your account so Hanna can provide the Service to you.
        </p>
        <h3>Usage and billing information</h3>
        <p>
          We record credits and token usage, your plan (for example Starter,
          Pro, Max, or Enterprise), and billing-cycle choices so we can enforce
          plan limits and show your remaining credits. Payment card details, if
          checkout is enabled, are processed by our payment provider — Hanna
          does not store full card numbers.
        </p>
        <h3>Technical information</h3>
        <p>
          We collect limited technical data needed to run and secure the
          Service, such as browser and device type, pages visited, timestamps,
          and error logs. We also use browser local storage on your device for
          preferences (for example your theme and accent colour) and to keep
          you signed in.
        </p>
        <h3>Connector and MCP information you provide</h3>
        <p>
          When you connect a third-party service or an MCP (Model Context
          Protocol) server, you may provide an endpoint URL, an API key, an
          access token, or other credentials for that service. Section 4
          explains exactly how those tokens are handled.
        </p>
      </Section>

      <Section number="3" title="How we use information">
        <p>We use your information to:</p>
        <ul>
          <li>Create and secure your account and keep you signed in;</li>
          <li>Provide Hanna&rsquo;s features, including AI responses, tasks, files, projects, and scheduled work;</li>
          <li>Connect to the third-party services and MCP servers you choose, and carry out actions there at your instruction;</li>
          <li>Measure and enforce credit and plan limits, prevent abuse, and keep the Service safe;</li>
          <li>Improve reliability and fix errors; and</li>
          <li>Communicate service notices, such as updates to these policies.</li>
        </ul>
        <p>
          We do <strong>not</strong> sell your personal information. We do not
          use your private chats, files, or connector tokens to train models
          for other users, and we do not use them for advertising.
        </p>
      </Section>

      <Section number="4" title="Your connector and MCP tokens stay private">
        <p>
          This section is specific to API keys, access tokens, refresh tokens,
          MCP server credentials, and similar secrets (&ldquo;tokens&rdquo;)
          that you provide so Hanna can connect to a service on your behalf.
        </p>
        <ul>
          <li>
            <strong>Private by design.</strong> Tokens you give Hanna are kept
            private to your account. They are never published, never shown in
            full in the Hanna interface after you enter them (at most a masked
            hint such as the last few characters), and never shared with other
            Hanna users.
          </li>
          <li>
            <strong>Encrypted at rest.</strong> Connector tokens and provider
            API keys are encrypted on our servers using AES-256-GCM encryption
            before storage. They are not stored in plain text in our database.
          </li>
          <li>
            <strong>Used only for your instruction.</strong> A token is used
            only to authenticate to the exact service or MCP server you
            connected, and only to perform actions you ask Hanna to perform in
            that service. We do not use your tokens for any other purpose, and
            we do not sell or rent access to them.
          </li>
          <li>
            <strong>Shared only with the service you chose.</strong> When you
            run a task, the relevant token is sent — over an encrypted
            connection — only to that service or MCP server, so it can verify
            that the action is authorised. It is not sent to advertisers or
            unrelated third parties.
          </li>
          <li>
            <strong>Access is limited.</strong> Tokens are decrypted only
            server-side, only when a connected action needs them, and only for
            your account (or contributors you have authorised on your
            workspace). Our systems are designed so tokens are not written to
            logs in plain text.
          </li>
          <li>
            <strong>Your responsibilities.</strong> Keep your tokens private
            on your side too: do not share them with other people, paste them
            into chats or emails, or commit them to code. Use the smallest
            permission scopes your provider offers, rotate tokens regularly,
            and revoke a token in the provider&rsquo;s own dashboard if you
            believe it has been exposed.
          </li>
          <li>
            <strong>Disconnecting deletes the token.</strong> When you
            disconnect a connector in Hanna, we delete the stored token for
            that connection. Revoking the token at the provider also stops
            Hanna from being able to use it.
          </li>
        </ul>
        <p>
          If you did not authorise a connection, or you suspect your token has
          been compromised, disconnect it in Hanna and revoke it with the
          provider immediately, then contact us at{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </p>
      </Section>

      <Section number="5" title="AI providers and other processors">
        <p>
          To provide Hanna&rsquo;s AI features, prompts and relevant workspace
          context are sent to the AI provider powering the model you use (for
          example Google Gemini). Providers process that data only to return
          responses and operate their service, under their own terms and
          privacy policies. Other processors help us host and secure the
          Service, authenticate sign-ins, and store data. When you connect a
          third-party service or MCP server, data needed for your requested
          action is exchanged with that service under its terms.
        </p>
        <p>
          Please do not paste secrets, passwords, or other people&rsquo;s
          private information into prompts unless you are authorised to share
          them and understand they will be processed to complete your request.
          Use the connector token fields — not chat messages — for API keys
          and tokens.
        </p>
      </Section>

      <Section number="6" title="Sharing">
        <p>We share information only in these cases:</p>
        <ul>
          <li><strong>At your direction</strong> — for example, when you connect a service or ask Hanna to act in one;</li>
          <li><strong>With service providers</strong> that host, authenticate, or process data for Hanna, under obligations to protect it;</li>
          <li><strong>For legal reasons</strong> — to comply with law, respond to lawful requests, or protect rights, safety, and security; or</li>
          <li><strong>Business transfer</strong> — if Hanna is merged, acquired, or sells assets, your information may transfer as part of that transaction, subject to this policy.</li>
        </ul>
      </Section>

      <Section number="7" title="Retention and deletion">
        <p>
          We keep account and workspace information while your account is
          active. You can delete chats, files, and tasks in Hanna, disconnect
          connectors (which deletes their stored tokens), and request account
          deletion by contacting us at{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
          After deletion we remove or anonymise your personal information,
          except where we must retain limited records for legal, security, or
          billing obligations. Backups are deleted on their normal cycle.
        </p>
      </Section>

      <Section number="8" title="Security">
        <p>
          We protect the Service with encryption in transit, encrypted storage
          of credentials (AES-256-GCM), access controls, and authentication
          through established providers. No online service is perfectly
          secure, so we cannot guarantee absolute security. Protect your
          account by using a strong, unique password (or a trusted sign-in
          provider), keeping your devices up to date, and signing out on
          shared devices.
        </p>
      </Section>

      <Section number="9" title="Your choices and rights">
        <p>
          You may access, correct, export, or delete much of your information
          directly in Hanna (Settings, chats, files, and connected services).
          Depending on where you live, you may also have rights to access,
          correct, delete, restrict, or port your personal information, and to
          object to certain processing. To exercise any right, contact us at{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>{" "}
          and we will respond within a reasonable time required by applicable
          law.
        </p>
      </Section>

      <Section number="10" title="Children">
        <p>
          Hanna is not directed at children under 13, and you must be at least
          13 years old — and old enough to consent where your local law
          requires a higher age, or have a parent or guardian&rsquo;s consent —
          to use the Service.
        </p>
      </Section>

      <Section number="11" title="Changes to this policy">
        <p>
          We may update this Privacy Policy from time to time. When we make
          material changes, we will update the effective date above and, where
          appropriate, notify you in the Service or by email. Continuing to use
          Hanna after a change takes effect means you accept the updated
          policy.
        </p>
      </Section>

      <Section number="12" title="Contact">
        <p>
          Questions about privacy or this policy: contact Hanna support at{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </p>
      </Section>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell
      eyebrow="Terms & Conditions"
      title="Terms and Conditions"
      intro="These Terms and Conditions govern your access to and use of Hanna. Please read them carefully — including the section on connector and MCP tokens, which explains that tokens you provide stay private and encrypted, and that actions Hanna takes through a connected service at your instruction are your responsibility."
    >
      <Section number="1" title="Acceptance of these Terms">
        <p>
          By creating an account, signing in, or otherwise using Hanna, you
          agree to these Terms and Conditions and to our{" "}
          <a href="/privacy-policy">Privacy Policy</a>. If you do not agree,
          do not create an account or use the Service. If you use Hanna on
          behalf of an organisation, you confirm you are authorised to accept
          these Terms for that organisation.
        </p>
      </Section>

      <Section number="2" title="The Service">
        <p>
          Hanna is an AI workspace for research, writing, planning, tasks,
          files, and operating third-party services you connect (including via
          connectors and MCP servers). Features, models, plans, and credit
          limits are described in the Service and on the Upgrade page, and may
          change over time.
        </p>
      </Section>

      <Section number="3" title="Accounts">
        <ul>
          <li>Provide accurate account information and keep it up to date.</li>
          <li>Keep your password and sign-in sessions secret; you are responsible for activity under your account.</li>
          <li>Tell us promptly at <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a> if you suspect unauthorised access.</li>
          <li>You must be at least 13 years old, and meet any higher consent age in your country (or have a parent or guardian&rsquo;s consent).</li>
        </ul>
      </Section>

      <Section number="4" title="Your content">
        <p>
          You retain ownership of the content you create or upload to Hanna
          (&ldquo;Your Content&rdquo;). To operate the Service, you grant Hanna
          a limited licence to host, copy, process, transmit, and display Your
          Content solely to provide features you request — including sending
          prompts to the AI provider you use and to services you connect. You
          are responsible for Your Content and for having the rights to upload
          it. Do not upload other people&rsquo;s private information or secrets
          unless you are authorised to do so.
        </p>
      </Section>

      <Section number="5" title="Connectors, MCP servers, and your tokens">
        <ul>
          <li>
            <strong>Your authorisation.</strong> When you connect a service or
            MCP server and provide a token or API key, you authorise Hanna to
            store it encrypted (AES-256-GCM) and use it only to authenticate
            to that service and perform actions there at your instruction.
          </li>
          <li>
            <strong>Keep tokens private.</strong> Tokens are credentials to
            your accounts. Never share them with other people, paste them into
            chats, or expose them in code or public repositories. Hanna will
            never ask for your tokens by email or chat — enter them only in
            Hanna&rsquo;s connector fields. Use least-privilege scopes and
            rotate tokens regularly.
          </li>
          <li>
            <strong>Your responsibility for connected actions.</strong> Actions
            Hanna takes in a connected service using your token are treated as
            actions taken by you. Review connected actions for accuracy where
            your provider allows, and disconnect a service or revoke its token
            at the provider at any time to stop further access.
          </li>
          <li>
            <strong>Your duty to the provider.</strong> You must obtain tokens
            lawfully, own or be authorised to use the connected account, and
            comply with that provider&rsquo;s terms. Hanna may disconnect a
            service or refuse actions if a token is revoked, a provider
            blocks access, or continued use would be unlawful or unsafe.
          </li>
          <li>
            <strong>Disconnecting.</strong> When you disconnect a connector in
            Hanna, we delete its stored token. Revoking the token with the
            provider is your responsibility and also prevents further use.
          </li>
        </ul>
        <p>
          How tokens are stored and protected is also described in Section 4 of
          our <a href="/privacy-policy">Privacy Policy</a>.
        </p>
      </Section>

      <Section number="6" title="Acceptable use">
        <p>You agree not to:</p>
        <ul>
          <li>Use Hanna for unlawful purposes, or to harm, harass, impersonate, or defraud others;</li>
          <li>Access accounts or services you are not authorised to use, or use someone else&rsquo;s tokens;</li>
          <li>Reverse-engineer, probe, or disrupt the Service, bypass credit or plan limits, or abuse trials and referrals;</li>
          <li>Upload malware, spam, or infringing content, or generate content that infringes others&rsquo; rights;</li>
          <li>Use the Service to compete by copying its non-public functionality, except where the law permits it; or</li>
          <li>Resell access to Hanna except as expressly allowed by your plan.</li>
        </ul>
        <p>
          We may suspend or terminate accounts that violate these Terms or
          create risk for other users or connected services.
        </p>
      </Section>

      <Section number="7" title="AI output">
        <p>
          Hanna&rsquo;s responses and outputs are generated by AI and may be
          inaccurate, incomplete, or out of date. They are not professional,
          legal, financial, or medical advice. You are responsible for checking
          important outputs before acting on them, including prices, store
          changes, messages sent, and transactions made through connected
          services. Similar outputs may be generated for other users.
        </p>
      </Section>

      <Section number="8" title="Plans, trials, credits, and billing">
        <ul>
          <li>Plan prices, features, and credit allowances are shown on the Upgrade page and at checkout. Prices may change with notice where required by law.</li>
          <li>Free trials (for example a 3-day trial with a discounted first month) convert to a paid plan unless you cancel before the trial ends. You may cancel anytime in the Service; cancellation stops future renewals.</li>
          <li>Credits are allowances for Service use, refresh as described for your plan, have no cash value, and are not transferable except within your workspace as the plan allows.</li>
          <li>Fees are payable in advance for the billing period chosen (monthly or annual). Except where the law requires otherwise or a promotion states otherwise, fees already paid are non-refundable.</li>
          <li>Payment is processed by our payment provider under its terms; Hanna does not store full card numbers.</li>
        </ul>
      </Section>

      <Section number="9" title="Third-party services">
        <p>
          Connectors, MCP servers, AI models, sign-in providers, and other
          third-party services are governed by their own terms and privacy
          policies. Hanna is not responsible for third-party services, their
          availability, or what happens to data inside those services after you
          authorise a connection. Availability of a connector may change if a
          provider changes its API or withdraws access.
        </p>
      </Section>

      <Section number="10" title="Availability and changes">
        <p>
          We aim to keep Hanna available and secure, but we do not guarantee
          uninterrupted or error-free operation. We may add, change, or remove
          features, and may update these Terms; material changes will be
          reflected by a new effective date above and, where appropriate,
          notice in the Service or by email. Continuing to use Hanna after
          changes take effect constitutes acceptance of the updated Terms.
        </p>
      </Section>

      <Section number="11" title="Intellectual property">
        <p>
          Hanna&rsquo;s software, design, branding, and non-public functionality
          belong to Hanna or its licensors and are protected by law. These
          Terms do not transfer any rights in Hanna to you, except the limited
          right to use the Service as described here. Your Content remains
          yours as described in Section 4.
        </p>
      </Section>

      <Section number="12" title="Disclaimers and limitation of liability">
        <p>
          The Service is provided &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo;, without warranties of any kind to the maximum
          extent permitted by law, including warranties of accuracy,
          fitness for a particular purpose, and non-infringement. To the
          maximum extent permitted by law, Hanna will not be liable for
          indirect, incidental, special, consequential, or punitive damages,
          or for loss of profits, data, or goodwill, arising from your use of
          the Service or from actions taken in connected services at your
          instruction. Nothing in these Terms excludes liability that cannot
          be excluded by law.
        </p>
      </Section>

      <Section number="13" title="Indemnity">
        <p>
          You agree to indemnify Hanna against claims, damages, and reasonable
          costs arising from your content, your use of the Service, your
          connected services and tokens, or your breach of these Terms,
          except where caused by Hanna&rsquo;s breach of these Terms or the
          Privacy Policy.
        </p>
      </Section>

      <Section number="14" title="Termination">
        <p>
          You may stop using Hanna and request deletion of your account at any
          time. We may suspend or terminate access if you breach these Terms,
          misuse credits or tokens, or use the Service unlawfully. Sections
          that by their nature should survive termination will survive,
          including ownership, disclaimers, limitation of liability, and
          indemnity.
        </p>
      </Section>

      <Section number="15" title="General and contact">
        <p>
          If any provision of these Terms is unenforceable, the remaining
          provisions continue in effect. These Terms, together with the Privacy
          Policy, are the entire agreement between you and Hanna about the
          Service. Failure to enforce a provision does not waive it. Questions
          about these Terms: contact us at{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </p>
      </Section>
    </LegalShell>
  );
}
