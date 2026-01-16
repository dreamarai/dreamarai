import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

const PrivacyPolicy = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="mb-6"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <h1 className="text-3xl font-bold mb-8">Privacy Policy</h1>
          
          <div className="space-y-6 text-muted-foreground">
            <p className="text-sm">Last updated: January 2025</p>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">1. Introduction</h2>
              <p>
                dreamarAI ("we", "our", or "the App") respects your privacy and is committed to protecting 
                your personal data. This Privacy Policy explains how we collect, use, and safeguard your 
                information when you use our application.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">2. Information We Collect</h2>
              <p>We collect the following types of information:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Account Information:</strong> Email address and authentication credentials</li>
                <li><strong>Dream Content:</strong> Dream descriptions you submit for visualization</li>
                <li><strong>Generated Content:</strong> AI-generated images and analyses</li>
                <li><strong>Usage Data:</strong> App usage patterns and preferences</li>
                <li><strong>Optional Profile Data:</strong> Age, demographics (if you choose to provide)</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">3. How We Use Your Information</h2>
              <p>We use your information to:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Provide and improve our dream visualization services</li>
                <li>Generate AI images and analyses based on your dreams</li>
                <li>Maintain your dream journal and history</li>
                <li>Process payments for premium features</li>
                <li>Send important service notifications</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">4. Research Consent</h2>
              <p>
                If you opt in to "Contribute to Dream Research," your dream data may be anonymized and 
                aggregated for research purposes. This is entirely optional and can be disabled at any 
                time in Settings. Anonymized data cannot be traced back to you.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">5. Data Storage and Security</h2>
              <p>
                Your data is stored securely using industry-standard encryption. We use secure cloud 
                infrastructure to protect your information. Dream content is encrypted at rest and in transit.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">6. Face Data</h2>
              <p>
                If you use the face insertion feature, face images are processed solely for the purpose 
                of generating personalized dream visualizations. Face data is:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Stored securely and only accessible by you</li>
                <li>Never shared with third parties</li>
                <li>Can be deleted at any time from your profile</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">7. Third-Party Services</h2>
              <p>We use the following third-party services:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>AI Providers:</strong> For image generation and analysis (data is processed but not stored by them)</li>
                <li><strong>Payment Processors:</strong> For subscription management</li>
                <li><strong>Analytics:</strong> To improve app performance (anonymized data only)</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">8. Your Rights</h2>
              <p>You have the right to:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Access your personal data</li>
                <li>Delete your account and all associated data</li>
                <li>Export your dream journal</li>
                <li>Opt out of research data contribution</li>
                <li>Control your privacy settings</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">9. Data Retention</h2>
              <p>
                We retain your data for as long as your account is active. Upon account deletion, 
                all personal data is permanently removed within 30 days. Anonymized research data 
                (if consented) may be retained indefinitely.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">10. Children's Privacy</h2>
              <p>
                The App is not intended for users under 13 years of age. We do not knowingly collect 
                personal information from children under 13.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">11. Changes to This Policy</h2>
              <p>
                We may update this Privacy Policy from time to time. We will notify you of significant 
                changes through the App or via email.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-semibold text-foreground">12. Contact Us</h2>
              <p>
                For privacy-related questions or concerns, please contact us through the App's support channels.
              </p>
            </section>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
