import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { Palette, ShieldCheck, Globe } from "lucide-react";
import { useAdminCopy } from "@/hooks/useAdminCopy";


interface Form {
  siteName: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
}

const DEFAULT: Form = {
  siteName: "Old Guys Cabinetry",
  logoUrl: "",
  faviconUrl: "",
  primaryColor: "#1a2b4a",
  accentColor: "#c9a227",
  tagline: "",
  supportEmail: "",
  supportPhone: "",
};

export default function BrandingSettingsAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const { data, isLoading } = trpc.emailSettings.getBrandingSettings.useQuery();
  const [form, setForm] = useState<Form>(DEFAULT);

  useEffect(() => {
    if (data) {
      setForm({
        siteName: data.siteName ?? "Old Guys Cabinetry",
        logoUrl: data.logoUrl ?? "",
        faviconUrl: data.faviconUrl ?? "",
        primaryColor: data.primaryColor ?? "#1a2b4a",
        accentColor: data.accentColor ?? "#c9a227",
        tagline: data.tagline ?? "",
        supportEmail: data.supportEmail ?? "",
        supportPhone: data.supportPhone ?? "",
      });
    }
  }, [data]);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const save = trpc.emailSettings.saveBrandingSettings.useMutation({
    onSuccess: () => {
      toast.success(tx("Branding settings saved"));
      utils.emailSettings.getBrandingSettings.invalidate();
    },
    onError: (e) => toast.error(tx("Could not save"), { description: e.message }),
  });

  if (isLoading) {
    return <div className="flex justify-center py-12"><Spinner /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Identity */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">{tx("Site Identity")}</CardTitle>
          </div>
          <CardDescription>
            {tx("Core brand identity shown across the site, affiliate storefronts, and emails.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{tx("Site Name")}</Label>
              <Input
                value={form.siteName}
                onChange={(e) => set({ siteName: e.target.value })}
                placeholder={tx("Old Guys Cabinetry")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Tagline")}</Label>
              <Input
                value={form.tagline}
                onChange={(e) => set({ tagline: e.target.value })}
                placeholder={tx("The Trade Platform for Cabinet Professionals")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Support Email")}</Label>
              <Input
                type="email"
                value={form.supportEmail}
                onChange={(e) => set({ supportEmail: e.target.value })}
                placeholder={tx("info@oldguyscabinetry.com")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Support Phone")}</Label>
              <Input
                value={form.supportPhone}
                onChange={(e) => set({ supportPhone: e.target.value })}
                placeholder="(555) 123-4567"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Logo & Favicon */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">{tx("Logo & Favicon")}</CardTitle>
          </div>
          <CardDescription>
            {tx("Paste a public URL for your logo and favicon. Upload images via the file storage tool first,\n            then paste the returned URL here.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>{tx("Logo URL")}</Label>
              <Input
                value={form.logoUrl}
                onChange={(e) => set({ logoUrl: e.target.value })}
                placeholder="https://..."
              />
              {form.logoUrl && (
                <img
                  src={form.logoUrl}
                  alt={tx("Logo preview")}
                  className="mt-2 h-12 object-contain rounded border p-1 bg-white"
                  onError={(e) => (e.currentTarget.style.display = "none")}
                />
              )}
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Favicon URL")}</Label>
              <Input
                value={form.faviconUrl}
                onChange={(e) => set({ faviconUrl: e.target.value })}
                placeholder="https://..."
              />
              {form.faviconUrl && (
                <img
                  src={form.faviconUrl}
                  alt={tx("Favicon preview")}
                  className="mt-2 h-8 w-8 object-contain rounded border p-1 bg-white"
                  onError={(e) => (e.currentTarget.style.display = "none")}
                />
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Colors */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">{tx("Brand Colors")}</CardTitle>
          </div>
          <CardDescription>
            {tx("Primary and accent colors used across the platform. Changes take effect after the next\n            deployment or page refresh.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>{tx("Primary Color")}</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.primaryColor}
                  onChange={(e) => set({ primaryColor: e.target.value })}
                  className="h-10 w-14 rounded border cursor-pointer"
                />
                <Input
                  value={form.primaryColor}
                  onChange={(e) => set({ primaryColor: e.target.value })}
                  placeholder="#1a2b4a"
                  className="font-mono"
                />
              </div>
              <div
                className="h-10 rounded-md border"
                style={{ backgroundColor: form.primaryColor }}
              />
            </div>
            <div className="space-y-2">
              <Label>{tx("Accent Color")}</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={form.accentColor}
                  onChange={(e) => set({ accentColor: e.target.value })}
                  className="h-10 w-14 rounded border cursor-pointer"
                />
                <Input
                  value={form.accentColor}
                  onChange={(e) => set({ accentColor: e.target.value })}
                  placeholder="#c9a227"
                  className="font-mono"
                />
              </div>
              <div
                className="h-10 rounded-md border"
                style={{ backgroundColor: form.accentColor }}
              />
            </div>
          </div>

          {/* Preview swatch */}
          <div
            className="rounded-lg p-4 flex items-center justify-between"
            style={{ backgroundColor: form.primaryColor }}
          >
            <span className="text-white font-semibold text-sm">{form.siteName || tx("Old Guys Cabinetry")}</span>
            <button
              className="px-4 py-1.5 rounded text-sm font-medium"
              style={{ backgroundColor: form.accentColor, color: form.primaryColor }}
            >
              {tx("Shop Now")}
            </button>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
          {save.isPending ? <Spinner className="h-4 w-4 mr-2" /> : <ShieldCheck className="h-4 w-4 mr-2" />}
          {tx("Save Branding")}
        </Button>
      </div>
    </div>
  );
}
