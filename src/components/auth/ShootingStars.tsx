/*
 * From Uiverse.io by John-CFO - https://uiverse.io/John-CFO/spicy-horse-10
 * MIT License, Copyright (c) John-CFO (John)
 */

import styles from "@/components/auth/starfield-login.module.css";

/**
 * Pure decorative shooting-stars animation rendered behind the auth pages.
 * Uses `pointer-events-none` and `aria-hidden` so it never interferes with forms.
 */
export function ShootingStars() {
  return (
    <div
      aria-hidden="true"
      className={`${styles.bgStars} text-violet-500/35 dark:text-white`}
    >
      <span className={styles.star} />
      <span className={styles.star} />
      <span className={styles.star} />
      <span className={styles.star} />
    </div>
  );
}
