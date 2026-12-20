"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Product } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { CURRENCIES } from "@/lib/currency";

interface ProductFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  onSaved: () => void;
}

export function ProductForm({
  open,
  onOpenChange,
  product,
  onSaved,
}: ProductFormProps) {
  const t = useTranslations("Business.catalog");
  const tCommon = useTranslations("Business.common");
  const supabase = createClient();
  const { accountId, defaultCurrency } = useAuth();

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("0");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setName(product?.name ?? "");
    setSku(product?.sku ?? "");
    setPrice(String(product?.price ?? 0));
    setCurrency(product?.currency || defaultCurrency);
    setDescription(product?.description ?? "");
    setImageUrl(product?.image_url ?? "");
    setIsActive(product?.is_active ?? true);
  }, [open, product, defaultCurrency]);
  /* eslint-enable react-hooks/set-state-in-effect */

  async function handleSave() {
    if (!name.trim()) {
      toast.error(t("toastNameRequired"));
      return;
    }
    setSaving(true);
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user || !accountId) {
      toast.error(tCommon("notSignedIn"));
      setSaving(false);
      return;
    }
    const payload = {
      name: name.trim(),
      sku: sku.trim() || null,
      price: Math.max(0, Number(price) || 0),
      currency,
      description: description.trim() || null,
      image_url: imageUrl.trim() || null,
      is_active: isActive,
    };
    const { error } = product
      ? await supabase.from("products").update(payload).eq("id", product.id)
      : await supabase
          .from("products")
          .insert({ ...payload, user_id: user.id, account_id: accountId });
    setSaving(false);
    if (error) {
      toast.error(tCommon("saveFailed"));
      return;
    }
    toast.success(product ? tCommon("updated") : tCommon("created"));
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-popover text-popover-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-popover-foreground">
            {product ? t("editProduct") : t("newProduct")}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label className="text-muted-foreground">{t("name")}</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border-border bg-muted text-foreground"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-muted-foreground">{t("sku")}</Label>
              <Input
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="border-border bg-muted text-foreground"
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-muted-foreground">{t("price")}</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="border-border bg-muted text-foreground"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-muted-foreground">{tCommon("currency")}</Label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-muted px-2.5 text-sm text-foreground outline-none focus:border-primary"
            >
              {(CURRENCIES.some((c) => c.code === currency)
                ? CURRENCIES
                : [{ code: currency, label: currency, symbol: currency }, ...CURRENCIES]
              ).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-muted-foreground">{t("description")}</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[70px] border-border bg-muted text-foreground"
            />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-muted-foreground">{t("imageUrl")}</Label>
            <Input
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://…"
              className="border-border bg-muted text-foreground"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 accent-primary"
            />
            {t("active")}
          </label>
        </div>
        <DialogFooter className="border-border bg-popover/50">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-border text-muted-foreground hover:bg-muted"
          >
            {tCommon("cancel")}
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            {saving ? tCommon("saving") : tCommon("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
