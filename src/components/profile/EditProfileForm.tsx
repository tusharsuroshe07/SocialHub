"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import {
  MediaUploader,
  type UploadedMedia,
} from "@/components/shared/MediaUploader";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateProfile } from "@/lib/actions/profile";
import { profileSchema } from "@/lib/validations/profile";
import { z } from "zod";

interface EditProfileFormProps {
  cloudName: string;
  initialProfile: {
    name: string;
    username: string;
    bio: string;
    image: string | null;
    isPrivate: boolean;
  };
}

export function EditProfileForm({
  cloudName,
  initialProfile,
}: EditProfileFormProps) {
  const router = useRouter();
  const schema = React.useMemo(() => profileSchema(cloudName), [cloudName]);
  type FormValues = z.input<typeof schema>;

  const [avatarUpload, setAvatarUpload] = React.useState<UploadedMedia | null>(
    null
  );
  const [removeAvatar, setRemoveAvatar] = React.useState(false);
  const [isPrivate, setIsPrivate] = React.useState(initialProfile.isPrivate);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initialProfile.name,
      username: initialProfile.username,
      bio: initialProfile.bio,
    },
  });

  const bioValue = useWatch({ control, name: "bio" }) ?? "";
  const previewSrc = removeAvatar
    ? null
    : avatarUpload?.mediaUrl ?? initialProfile.image;

  async function onSubmit(values: FormValues) {
    const payload = {
      name: values.name,
      username: values.username,
      bio: values.bio,
      isPrivate,
      ...(avatarUpload
        ? {
            image: avatarUpload.mediaUrl,
            imagePublicId: avatarUpload.mediaPublicId,
            removeAvatar: false,
          }
        : removeAvatar
          ? { removeAvatar: true }
          : {}),
    };

    const result = await updateProfile(payload);
    if (!result.ok) {
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          if (field === "name" || field === "username" || field === "bio") {
            setError(field, { message: messages[0] });
          }
        }
      }
      toast.error(result.error);
      return;
    }

    toast.success("Profile updated!");
    router.push(`/u/${result.data.username}`);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit profile</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <UserAvatar
                src={previewSrc}
                name={initialProfile.name}
                username={initialProfile.username}
                size="lg"
              />
              <div className="space-y-1">
                <p className="text-sm font-medium">@{initialProfile.username}</p>
                {previewSrc ? (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs text-destructive"
                    onClick={() => {
                      setAvatarUpload(null);
                      setRemoveAvatar(true);
                    }}
                  >
                    Remove current photo
                  </Button>
                ) : null}
              </div>
            </div>

            <MediaUploader
              purpose="avatar"
              value={avatarUpload}
              onChange={(next) => {
                setAvatarUpload(next);
                if (next) setRemoveAvatar(false);
              }}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="name">Display name</Label>
            <Input
              id="name"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            {errors.name ? (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              aria-invalid={Boolean(errors.username)}
              {...register("username")}
            />
            {errors.username ? (
              <p className="text-xs text-destructive">{errors.username.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="bio">Bio</Label>
              <span className="text-xs text-muted-foreground">
                {bioValue.length}/150
              </span>
            </div>
            <Textarea
              id="bio"
              rows={3}
              maxLength={150}
              placeholder="Tell people a little about you..."
              aria-invalid={Boolean(errors.bio)}
              {...register("bio")}
            />
            {errors.bio ? (
              <p className="text-xs text-destructive">{errors.bio.message}</p>
            ) : null}
          </div>

          <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-muted/35 p-4">
            <div className="space-y-0.5">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                <Lock className="size-4 text-muted-foreground" />
                Private account
              </p>
              <p className="text-xs text-muted-foreground">
                Only approved followers can see your posts, followers, and
                following lists. Switching back to public auto-accepts pending
                requests.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={isPrivate ? "default" : "outline"}
              disabled={isSubmitting}
              onClick={() => setIsPrivate((prev) => !prev)}
            >
              {isPrivate ? "Private" : "Public"}
            </Button>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
