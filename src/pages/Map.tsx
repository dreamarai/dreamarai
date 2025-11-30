import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { ArrowLeft, Globe } from "lucide-react";

const Map = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-nebula p-4">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Button variant="ghost" onClick={() => navigate("/")} className="mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>

          <div className="bg-card/80 backdrop-blur-sm border border-border rounded-2xl p-8 shadow-deep text-center">
            <Globe className="h-16 w-16 mx-auto mb-4 text-primary" />
            <h1 className="text-3xl font-bold mb-2">Global Dream Map</h1>
            <p className="text-muted-foreground mb-6">
              Explore trending dreams from around the world
            </p>
            <div className="bg-muted/20 rounded-xl p-12 border border-dashed border-border">
              <p className="text-sm text-muted-foreground">
                Interactive map coming soon...
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Map;
