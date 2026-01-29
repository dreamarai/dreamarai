import { useState, useEffect, useCallback, useRef } from "react";
import { Plus, X, Check, Users, Crop, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import Cropper, { Area } from "react-easy-crop";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Face {
  id: string;
  face_image_url: string;
  face_name: string | null;
}

interface FaceSelectorProps {
  selectedFaces: string[];
  onFacesChange: (faceIds: string[]) => void;
}

// Maximum output size for face images to keep file sizes small
const MAX_FACE_SIZE = 512;

// Helper function to create cropped image with size limits
const createCroppedImage = async (
  imageSrc: string,
  pixelCrop: Area
): Promise<Blob> => {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("Could not get canvas context");

  // Limit output size to prevent huge files
  const scale = Math.min(1, MAX_FACE_SIZE / Math.max(pixelCrop.width, pixelCrop.height));
  const outputWidth = Math.round(pixelCrop.width * scale);
  const outputHeight = Math.round(pixelCrop.height * scale);

  canvas.width = outputWidth;
  canvas.height = outputHeight;

  // Enable high-quality image smoothing for downscaling
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    outputWidth,
    outputHeight
  );

  // Use JPEG with high quality (0.92) for much smaller file sizes
  // This typically reduces file size by 80-90% compared to PNG
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to create blob"));
      },
      "image/jpeg",
      0.92
    );
  });
};

const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.src = url;
  });

export const FaceSelector = ({ selectedFaces, onFacesChange }: FaceSelectorProps) => {
  const { toast } = useToast();
  const [faces, setFaces] = useState<Face[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  
  // Crop state
  const [showCropDialog, setShowCropDialog] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const checkScrollButtons = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 5);
    }
  }, []);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = 200;
      scrollRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    fetchFaces();
  }, []);

  useEffect(() => {
    checkScrollButtons();
    const scrollEl = scrollRef.current;
    if (scrollEl) {
      scrollEl.addEventListener("scroll", checkScrollButtons);
      window.addEventListener("resize", checkScrollButtons);
      return () => {
        scrollEl.removeEventListener("scroll", checkScrollButtons);
        window.removeEventListener("resize", checkScrollButtons);
      };
    }
  }, [faces, checkScrollButtons]);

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
      
      // Generate signed URLs for each face (bucket is now private)
      const facesWithSignedUrls = await Promise.all(
        (data || []).map(async (face) => {
          // Extract file path from the stored URL
          const urlParts = face.face_image_url.split("/face-images/");
          if (urlParts.length === 2) {
            const filePath = urlParts[1];
            const { data: signedData } = await supabase.storage
              .from("face-images")
              .createSignedUrl(filePath, 3600); // 1 hour expiry
            
            return {
              ...face,
              face_image_url: signedData?.signedUrl || face.face_image_url,
            };
          }
          return face;
        })
      );
      
      setFaces(facesWithSignedUrls);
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

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please upload an image smaller than 10MB",
        variant: "destructive",
      });
      return;
    }

    // Read file and show crop dialog
    const reader = new FileReader();
    reader.onload = () => {
      setImageToCrop(reader.result as string);
      setShowCropDialog(true);
    };
    reader.readAsDataURL(file);
    
    // Reset input
    event.target.value = "";
  };

  const onCropComplete = useCallback((croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleSaveCrop = async () => {
    if (!imageToCrop || !croppedAreaPixels) return;

    setUploading(true);
    setShowCropDialog(false);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create cropped image
      const croppedBlob = await createCroppedImage(imageToCrop, croppedAreaPixels);

      // Upload to storage as JPEG with randomized filename (smaller file sizes)
      const fileName = `${user.id}/${crypto.randomUUID()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("face-images")
        .upload(fileName, croppedBlob, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Store the file path reference (bucket is private, we'll use signed URLs to display)
      // Store a reference URL that we can parse to get the file path for signed URLs
      const storageUrl = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/face-images/${fileName}`;

      // Save to database with reference path
      const { error: dbError } = await supabase
        .from("user_faces")
        .insert({
          user_id: user.id,
          face_image_url: storageUrl,
          face_name: null,
        });

      if (dbError) throw dbError;

      toast({
        title: "Face saved!",
        description: "Your cropped face has been saved successfully",
      });

      await fetchFaces();
    } catch (error: any) {
      console.error("Error saving face:", error);
      toast({
        title: "Save failed",
        description: error.message || "Could not save the cropped face",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setImageToCrop(null);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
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
    <>
      <div className="space-y-4">
        {/* Scroll container with Apple-style arrows */}
        <div className="relative">
          {/* Left scroll arrow */}
          <AnimatePresence>
            {canScrollLeft && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => scroll("left")}
                className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 flex items-center justify-center shadow-lg hover:bg-background transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-foreground" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Right scroll arrow */}
          <AnimatePresence>
            {canScrollRight && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => scroll("right")}
                className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 flex items-center justify-center shadow-lg hover:bg-background transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-foreground" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Scrollable face list */}
          <div 
            ref={scrollRef}
            className="flex items-center gap-3 overflow-x-auto pb-2 px-1 scrollbar-hide"
          >
            {/* Upload new face button */}
            <label htmlFor="face-upload" className="cursor-pointer flex-shrink-0">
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
                className="w-16 h-16 rounded-full bg-primary/20 border-2 border-dashed border-primary flex items-center justify-center hover:bg-primary/30 transition-colors"
              >
                {uploading ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                ) : (
                  <Crop className="w-6 h-6 text-primary" />
                )}
              </motion.div>
            </label>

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
                        <div className="bg-purple-500 rounded-full w-7 h-7 flex items-center justify-center">
                          <span className="text-white font-bold text-sm">
                            {selectedFaces.indexOf(face.id) + 1}
                          </span>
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
        </div>

        <p className="text-xs text-muted-foreground">
          Upload a photo and manually crop the face you want
        </p>

        {selectedFaces.length > 0 && (
          <div className="text-xs text-muted-foreground space-y-1">
            <p>{selectedFaces.length} face{selectedFaces.length > 1 ? "s" : ""} selected</p>
            {selectedFaces.length > 1 && (
              <p className="text-primary/80">
                Tip: Use (1), (2), etc. in your description to reference specific faces
              </p>
            )}
          </div>
        )}
      </div>

      {/* Crop Dialog */}
      <Dialog open={showCropDialog} onOpenChange={setShowCropDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Crop Face</DialogTitle>
          </DialogHeader>
          <div className="relative h-[400px] w-full bg-black">
            {imageToCrop && (
              <Cropper
                image={imageToCrop}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
                cropShape="round"
              />
            )}
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Zoom</label>
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCropDialog(false);
                  setImageToCrop(null);
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleSaveCrop}>
                Save Face
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
