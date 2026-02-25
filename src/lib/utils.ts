import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Generates a formatted image URL with proper filename for copying/downloading
 * Format: autoshabani+{code}+{brand}.{extension}
 */
export function getImageUrlWithFilename(imageUrl: string | null | undefined, code: string, brand: string): string {
  if (!imageUrl) return '';
  
  try {
    const url = new URL(imageUrl);
    // Get file extension from original URL or default to jpg
    const extension = url.pathname.match(/\.(jpg|jpeg|png|gif|webp)$/i)?.[1]?.toLowerCase() || 'jpg';
    
    // Create filename: autoshabani+code+brand.extension
    const filename = `autoshabani+${code}+${brand}.${extension}`;
    
    // Add filename as query parameter (helps with download naming and makes it visible in URL)
    url.searchParams.set('filename', filename);
    // Also add as a visible parameter for better URL readability
    url.searchParams.set('name', filename);
    
    return url.toString();
  } catch {
    // If URL parsing fails, return original URL
    return imageUrl;
  }
}

/**
 * Gets the formatted filename for an image
 * Format: autoshabani+{code}+{brand}.{extension}
 */
export function getImageFilename(code: string, brand: string, imageUrl?: string | null): string {
  if (!imageUrl) {
    return `autoshabani+${code}+${brand}.jpg`;
  }
  
  try {
    const url = new URL(imageUrl);
    const extension = url.pathname.match(/\.(jpg|jpeg|png|gif|webp)$/i)?.[1]?.toLowerCase() || 'jpg';
    return `autoshabani+${code}+${brand}.${extension}`;
  } catch {
    return `autoshabani+${code}+${brand}.jpg`;
  }
}

/**
 * Downloads an image with the proper filename
 */
export async function downloadImageWithFilename(imageUrl: string, filename: string) {
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  } catch (error) {
    console.error('Error downloading image:', error);
  }
}
