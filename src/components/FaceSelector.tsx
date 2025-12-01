import { useState, useEffect } from "react";
import { Plus, X, Check, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";

interface Face {
  id: string;
  face_image_url: string;
  face_name: string | null;
}

interface FaceSelectorProps {
  selectedFaces: string[];
  onFacesChange: (faceIds: string[]) => void;
}

export const FaceSelector = ({ selectedFaces, onFacesChange }: FaceSelectorProps) => {
  const { toast } = useToast();
  const [faces, setFaces] = useState<Face[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFaces();
  }, []);

  const fetchFaces = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("user_faces")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setFaces(data || []);
    } catch (error: any) {
      console.error("Error fetching faces:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please upload an image file",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (10MB to match server-side limit)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload an image smaller than 10MB",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      toast({
        title: "Detecting faces...",
        description: "Analyzing your photo for faces",
      });

      // Create form data for the edge function
      const formData = new FormData();
      formData.append('image', file);

      // Call server-side face detection
      const { data, error } = await supabase.functions.invoke('detect-faces', {
        body: formData,
      });

      if (error) {
        throw error;
      }

      if (data.error) {
        throw new Error(data.error);
      }

      if (!data.faces || data.faces.length === 0) {
        toast({
          title: "No faces detected",
          description: "Try a clear, well-lit photo with visible faces. Group photos work best when faces are facing the camera.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: data.message || `${data.faces.length} face${data.faces.length > 1 ? 's' : ''} detected!`,
        description: "Your faces have been saved successfully",
      });
      
      await fetchFaces(); // Refresh the face list
    } catch (error: any) {
      console.error("Error processing image:", error);
      
      toast({
        title: "Upload failed",
        description: error.message || "Could not process the image. Please try another photo.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      // Reset input
      event.target.value = "";
    }
  };

  const toggleFaceSelection = (faceId: string) => {
    if (selectedFaces.includes(faceId)) {
      onFacesChange(selectedFaces.filter((id) => id !== faceId));
    } else {
      onFacesChange([...selectedFaces, faceId]);
    }
  };

  const removeFace = async (faceId: string, faceImageUrl: string) => {
    try {
      const { error } = await supabase
        .from("user_faces")
        .delete()
        .eq("id", faceId);

      if (error) throw error;

      // Remove from storage
      const fileName = faceImageUrl.split("/").slice(-2).join("/");
      await supabase.storage.from("face-images").remove([fileName]);

      setFaces(faces.filter((f) => f.id !== faceId));
      onFacesChange(selectedFaces.filter((id) => id !== faceId));
      
      toast({
        title: "Face removed",
        description: "The face has been deleted",
      });
    } catch (error: any) {
      console.error("Error removing face:", error);
      toast({
        title: "Error",
        description: "Could not remove face",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-primary scrollbar-track-muted">
        {/* Upload new face button */}
        <label htmlFor="face-upload" className="cursor-pointer">
          <input
            id="face-upload"
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            disabled={uploading}
            className="hidden"
          />
          <motion.div
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex-shrink-0 w-16 h-16 rounded-full bg-primary/20 border-2 border-dashed border-primary flex items-center justify-center hover:bg-primary/30 transition-colors"
          >
            {uploading ? (
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            ) : (
              <Users className="w-6 h-6 text-primary" />
            )}
          </motion.div>
        </label>
        <p className="text-xs text-muted-foreground text-center mt-2">
          Upload group photos - we'll detect and save each face separately
        </p>

        {/* Existing faces */}
        <AnimatePresence>
          {faces.map((face) => (
            <motion.div
              key={face.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="relative flex-shrink-0 group"
            >
              <motion.button
                onClick={() => toggleFaceSelection(face.id)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`relative w-16 h-16 rounded-full overflow-hidden border-[3px] transition-all ${
                  selectedFaces.includes(face.id)
                    ? "border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.6)]"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <img
                  src={face.face_image_url}
                  alt={face.face_name || "Face"}
                  className="w-full h-full object-cover"
                />
                {selectedFaces.includes(face.id) && (
                  <div className="absolute inset-0 bg-purple-500/30 flex items-center justify-center">
                    <div className="bg-purple-500 rounded-full p-1">
                      <Check className="w-6 h-6 text-white" />
                    </div>
                  </div>
                )}
              </motion.button>
              <button
                onClick={() => removeFace(face.id, face.face_image_url)}
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {selectedFaces.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {selectedFaces.length} face{selectedFaces.length > 1 ? "s" : ""} selected
        </p>
      )}
    </div>
  );
};
