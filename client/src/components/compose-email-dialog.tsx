import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Send, X, Loader2, Sparkles } from "lucide-react";

interface ComposeEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ComposeEmailDialog({ open, onOpenChange }: ComposeEmailDialogProps) {
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const sendEmailMutation = useMutation({
    mutationFn: async (data: { to: string; subject: string; body: string }) => {
      const res = await fetch("/api/gmail/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erreur lors de l'envoi");
      }
      return json;
    },
    onSuccess: () => {
      toast({
        title: "Email envoyé",
        description: "Votre message a été envoyé avec succès.",
      });
      resetForm();
      onOpenChange(false);
      // Invalidate all related queries for instant refresh
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/sent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/gmail/inbox"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sidebar/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/labels/email-counts"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur d'envoi",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const boostMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await fetch("/api/ai/boost-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Erreur lors de l'amélioration");
      }
      return json;
    },
    onSuccess: (data) => {
      setBody(data.improved);
      toast({
        title: "Message amélioré",
        description: "Votre message a été amélioré avec un ton professionnel.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erreur IA",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setTo("");
    setSubject("");
    setBody("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!to.trim()) {
      toast({
        title: "Destinataire requis",
        description: "Veuillez saisir une adresse email.",
        variant: "destructive",
      });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to.trim())) {
      toast({
        title: "Email invalide",
        description: "Veuillez saisir une adresse email valide.",
        variant: "destructive",
      });
      return;
    }

    sendEmailMutation.mutate({
      to: to.trim(),
      subject: subject.trim() || "(Sans objet)",
      body: body.trim(),
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      onOpenChange(true);
    } else {
      if (to || subject || body) {
        if (confirm("Voulez-vous vraiment fermer ? Votre brouillon sera perdu.")) {
          resetForm();
          onOpenChange(false);
        }
      } else {
        onOpenChange(false);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[600px]" data-testid="dialog-compose-email">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5 text-primary" />
            Nouveau message
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="to">À</Label>
            <Input
              id="to"
              type="email"
              placeholder="destinataire@exemple.com"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              data-testid="input-email-to"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject">Objet</Label>
            <Input
              id="subject"
              type="text"
              placeholder="Objet du message"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              data-testid="input-email-subject"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="body">Message</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => boostMessageMutation.mutate(body)}
                disabled={boostMessageMutation.isPending || !body.trim()}
                data-testid="button-boost-ia"
                className="text-primary border-primary/30 hover:bg-primary/10"
              >
                {boostMessageMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Boost IA
              </Button>
            </div>
            <Textarea
              id="body"
              placeholder="Écrivez votre message ici..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="min-h-[200px] resize-none"
              data-testid="input-email-body"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={sendEmailMutation.isPending}
              data-testid="button-cancel-email"
            >
              <X className="h-4 w-4 mr-2" />
              Annuler
            </Button>
            <Button
              type="submit"
              disabled={sendEmailMutation.isPending || !to.trim()}
              data-testid="button-send-email"
            >
              {sendEmailMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Envoyer
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
