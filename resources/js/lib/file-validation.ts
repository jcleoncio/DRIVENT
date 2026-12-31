import type { ChangeEvent } from 'react';
import { toast } from 'sonner';

/**
 * Validates selected file(s) against a maximum size in MB.
 * Clears the file input and shows a toast if any file exceeds the limit.
 */
export function validateSelectedFiles(
    event: ChangeEvent<HTMLInputElement>,
    maxMb: number,
): File[] {
    const files = Array.from(event.target.files ?? []);
    const maxBytes = maxMb * 1024 * 1024;
    const oversized = files.find((file) => file.size > maxBytes);

    if (oversized) {
        const sizeMb = (oversized.size / 1024 / 1024).toFixed(1);
        toast.error(
            `"${oversized.name}" is ${sizeMb} MB, which exceeds the ${maxMb} MB upload limit.`,
        );
        event.target.value = '';
        return [];
    }

    return files;
}
