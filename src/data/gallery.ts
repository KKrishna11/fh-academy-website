// Gallery photos. Add a new photo: drop the .jpg into src/assets/gallery/, import it here, add one line to GALLERY.
// Keep photos around 1800px wide and under about 400 KB so the pages stay fast on mobile.
import plaque from '../assets/gallery/academy-plaque.jpg';
import classroom from '../assets/gallery/academy-classroom.jpg';
import seatingGarden from '../assets/gallery/academy-seating-garden.jpg';
import arches from '../assets/gallery/academy-arches.jpg';
import stylingFloor from '../assets/gallery/academy-styling-floor.jpg';
import reception from '../assets/gallery/academy-reception.jpg';
import courtyard from '../assets/gallery/academy-courtyard.jpg';

export type GalleryItem = { src: string; alt: string; w: number; h: number };

export const GALLERY: GalleryItem[] = [
    { src: classroom, alt: 'Florian Hurel Academy classroom with rows of black chairs facing the Academy screen', w: 1800, h: 1200 },
    { src: plaque, alt: 'Florian Hurel Academy brass-framed plaque on a stone-tile wall', w: 1670, h: 940 },
    { src: seatingGarden, alt: 'Academy classroom with arched windows looking onto the garden seating area', w: 1800, h: 1212 },
    { src: arches, alt: 'Academy seating area framed by arched doorways and an editorial portrait on the wall', w: 1800, h: 1245 },
    { src: stylingFloor, alt: 'Styling floor at the Academy with mirrors, black chairs and arched alcoves', w: 1800, h: 1200 },
    { src: reception, alt: 'Academy reception with product shelves, a warm pendant lamp and an arched wooden door', w: 1800, h: 1200 },
    { src: courtyard, alt: 'Courtyard seating at the Academy with a round wooden table among plants', w: 1800, h: 1200 },
];

/** The photos shown on the home page strip (first five). */
export const HOME_GALLERY = GALLERY.slice(0, 5);
