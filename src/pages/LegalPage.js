import React from "react";

const LegalPage = () => {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 px-6 py-10 md:px-16 lg:px-32">
      <h1 className="text-4xl font-bold mb-6 text-center text-indigo-600">VYDRA Legal</h1>
      <p className="text-center text-sm text-gray-500 mb-10">
        Last Updated: October 2025
      </p>

      {/* Privacy Policy */}
      <section id="privacy" className="mb-12">
        <h2 className="text-2xl font-semibold mb-4 text-indigo-500">Privacy Policy</h2>
        <p className="mb-4">
          Welcome to <strong>VYDRA</strong>. Your privacy is important to us. This section explains what we collect and how we use it.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Information We Collect</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>
            <strong>Personal Information:</strong> We collect email addresses only when you voluntarily provide them (e.g., support, newsletter).
          </li>
          <li>
            <strong>Usage Data:</strong> Non-identifying data such as pages visited, downloads made, and timestamps for analytics and service improvements.
          </li>
          <li>
            <strong>Device & Connection Info:</strong> Browser type, OS, and IP address (used for analytics, security, and abuse prevention).
          </li>
        </ul>

        <h3 className="font-semibold mt-6 mb-2">How We Use Information</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>To provide, maintain, and improve VYDRA features.</li>
          <li>To show ads to free users via third-party ad providers (e.g., Google AdSense).</li>
          <li>To analyze usage and detect/prevent abuse or fraud.</li>
        </ul>

        <h3 className="font-semibold mt-6 mb-2">Cookies & Tracking</h3>
        <p>
          VYDRA uses cookies and similar technologies to remember preferences, manage sessions, and measure ad performance. 
          You may disable cookies in your browser, but some site features may not function as intended.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Third-Party Services</h3>
        <p>
          We use third-party services such as Google AdSense and analytics providers. These services may collect and process data 
          according to their own policies. Learn more about how Google uses data on partner sites: 
          <a href="https://policies.google.com/technologies/partner-sites" className="text-indigo-600 ml-1 underline">
            Google partner site policies
          </a>.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Data Security</h3>
        <p>
          We employ industry-standard measures (secure servers, encryption in transit, restricted access) to protect data, 
          but no system is 100% secure.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Your Rights</h3>
        <p>
          You may request access to or deletion of your personal data. To submit a request, contact us at the address below.
        </p>
      </section>

      {/* Terms of Use */}
      <section id="terms" className="mb-12">
        <h2 className="text-2xl font-semibold mb-4 text-indigo-500">Terms of Use</h2>
        <p>
          These Terms govern your use of VYDRA. By using the service you accept these terms.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Service Description</h3>
        <p>
          VYDRA provides tools for downloading publicly available videos, extracting audio, and simple AI editing features. 
          You are responsible for ensuring you have rights to use any content you download.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Legal Safety Disclaimer</h3>
        <p className="bg-gray-100 p-4 rounded-lg border border-gray-300">
          <strong>Disclaimer:</strong> VYDRA does not host or store any copyrighted materials. 
          All content downloaded using VYDRA must be publicly accessible and legally shareable. 
          Users are solely responsible for ensuring that they have the right to download, reproduce, or distribute any content 
          accessed through VYDRA. The platform’s tools are intended for personal and educational use only. 
          Misuse of this service for illegal downloading or redistribution is strictly prohibited.
        </p>

        <h3 className="font-semibold mt-6 mb-2">User Conduct</h3>
        <ul className="list-disc list-inside space-y-1">
          <li>Do not use VYDRA to infringe copyrights or break the law.</li>
          <li>Do not upload or request content that is abusive, pornographic, or illegal.</li>
        </ul>

        <h3 className="font-semibold mt-6 mb-2">Disclaimer & Limitation of Liability</h3>
        <p>
          VYDRA is provided "as is". To the fullest extent permitted by law, we disclaim warranties and limit liability 
          for damages arising from use of the service.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Payment & Subscriptions</h3>
        <p>
          If you subscribe to a paid plan, payment and refund policies will be explained on the Plans page and during checkout.
        </p>

        <h3 className="font-semibold mt-6 mb-2">Changes to Terms</h3>
        <p>
          We may update these Terms occasionally; updates will be posted here with the revised "Last Updated" date.
        </p>
      </section>

      {/* Contact */}
      <section id="contact">
        <h2 className="text-2xl font-semibold mb-4 text-indigo-500">Contact</h2>
        <p>
          For support, inquiries, or legal requests, contact us at:
        </p>
        <p className="font-semibold mt-2">
          📧 <a href="mailto:contact.vydra@gmail.com" className="text-indigo-600 underline">contact.vydra@gmail.com</a>
        </p>

        <h3 className="font-semibold mt-6 mb-2">Data Requests</h3>
        <p>
          To request deletion or access to your data, email us with a clear subject line like 
          <strong> "DATA ACCESS REQUEST"</strong> and include the email or identifier associated with your account.
        </p>
      </section>

      <footer className="text-center text-gray-400 mt-16">
        © 2025 VYDRA. All rights reserved.
      </footer>
    </div>
  );
};

export default LegalPage;
