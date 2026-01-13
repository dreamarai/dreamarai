import { ArrowLeft, Shield, Heart, Sparkles, AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { motion } from "framer-motion";

const Ethics = () => {
  const navigate = useNavigate();

  const principles = [
    {
      icon: Sparkles,
      title: "Creative Journaling Only",
      description: "dreamarAI is a creative journaling and storytelling companion. We help you explore your dreams through imagination and narrative — like a writing prompt buddy, not a therapist."
    },
    {
      icon: Shield,
      title: "No Medical Claims",
      description: "We do not provide medical, psychological, or therapeutic advice. Our dream reflections are for entertainment and creative exploration only. Always consult qualified professionals for health concerns."
    },
    {
      icon: Heart,
      title: "Your Dreams, Your Story",
      description: "dreamarAI does not influence, control, or modify your dreams. We simply help you reflect on and journal about the dreams you naturally experience."
    },
    {
      icon: AlertTriangle,
      title: "Entertainment Purpose",
      description: "All dream interpretations, symbols, and insights are for fun and creative reflection — similar to horoscopes or tarot readings. They are not scientific predictions or psychological assessments."
    }
  ];

  const safeguards = [
    "No persistent mood tracking or mental health scoring",
    "No medical or psychological terminology in our responses",
    "Dream analysis can be fully disabled in settings",
    "All data is private and never used for health profiling",
    "We never suggest dreams predict the future",
    "Reflections are framed as creative storytelling, not therapy"
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-primary/5 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-4 mb-8"
        >
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Our Ethics & Approach</h1>
            <p className="text-muted-foreground text-sm">How dreamarAI respects your wellbeing</p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8 p-6 rounded-2xl bg-gradient-to-r from-primary/10 to-secondary/10 border border-primary/20"
        >
          <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Our Promise
          </h2>
          <p className="text-muted-foreground leading-relaxed">
            dreamarAI is designed purely for <strong>creative journaling and entertainment</strong>. 
            We believe dreams are fascinating stories your mind creates, and we help you explore 
            them through imagination — not interpretation. We are not a medical device, therapy tool, 
            or health application.
          </p>
        </motion.div>

        <div className="grid gap-4 mb-8">
          {principles.map((principle, index) => (
            <motion.div
              key={principle.title}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 + index * 0.1 }}
            >
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-3 text-lg">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <principle.icon className="h-5 w-5 text-primary" />
                    </div>
                    {principle.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {principle.description}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-green-500" />
                Built-in Safeguards
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {safeguards.map((safeguard, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-muted-foreground">
                    <span className="text-green-500 mt-0.5">✓</span>
                    {safeguard}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </motion.div>

        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="text-center text-xs text-muted-foreground mt-8"
        >
          Questions? Contact us at support@dreamar.ai
        </motion.p>
      </div>
    </div>
  );
};

export default Ethics;
