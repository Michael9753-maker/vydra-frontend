import React from "react";

export default function DmcaPage() {
  return (
    <main className="min-h-screen bg-gray-50 py-12 px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow p-8">
        <h1 className="text-3xl font-bold text-indigo-600 mb-2">VYDRA — DMCA / Copyright Policy</h1>
        <p className="text-sm text-gray-500 mb-6">Last updated: October 2025</p>

        <section className="prose prose-sm mb-6">
          <h2>How to file a DMCA notice</h2>
          <p>
            If you believe that content accessible through VYDRA infringes your copyright, please send a written
            notification containing the items listed below. Providing complete information will help us process your
            request faster.
          </p>

          <ol>
            <li>Your full legal name, company (if applicable), and contact information (email and phone number).</li>
            <li>A description of the copyrighted work(s) that you claim have been infringed.</li>
            <li>The specific location(s) of the infringing material (for example, the exact URL or the link as used in VYDRA).</li>
            <li>A statement, under penalty of perjury, that you have a good-faith belief that the use of the material is not authorized by the copyright owner, its agent, or the law.</li>
            <li>A statement that the information in your notice is accurate, and that you are the copyright owner or authorized to act on behalf of the owner.</li>
            <li>Your physical or electronic signature (typing your full name is acceptable for email notices).</li>
          </ol>

          <p>
            Send DMCA notices to: <a className="text-indigo-600 underline" href="mailto:dmca@vydra.app">dmca@vydra.app</a>
            (or temporarily <a className="text-indigo-600 underline" href="mailto:contact.vydra@gmail.com">contact.vydra@gmail.com</a>).
          </p>

          <h3>What happens next</h3>
          <p>
            After we receive a proper DMCA notice, we will promptly investigate and, if we determine the material is
            infringing, remove or disable access to the content in question. We aim to acknowledge receipt within 48
            hours and resolve valid claims as quickly as possible.
          </p>

          <h3>Counter-Notices</h3>
          <p>
            If you believe your material was removed in error, you may submit a counter-notice. A valid counter-notice
            should include your contact information, identification of the removed material, a statement under penalty of
            perjury that you have a good-faith belief the material was removed by mistake or misidentification, and your
            physical or electronic signature. Upon receipt of a valid counter-notice, we may restore the content after
            the required legal waiting period unless the original claimant files a court action.
          </p>

          <h3>Repeat Infringement</h3>
          <p>
            VYDRA reserves the right to suspend or terminate accounts that repeatedly post infringing material.
          </p>

          <h3>Contact</h3>
          <p>
            For DMCA or copyright questions, email <a className="text-indigo-600 underline" href="mailto:dmca@vydra.app">dmca@vydra.app</a>.
            Please include "DMCA" in the subject line.
          </p>
        </section>

        <footer className="text-sm text-gray-500">
          <p>© 2025 VYDRA. All rights reserved.</p>
        </footer>
      </div>
    </main>
  );
}
