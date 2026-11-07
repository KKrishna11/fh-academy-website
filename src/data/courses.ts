// Course data. Source of truth: the official Academy 2027 course reference (brochure).
// Do not add courses, prices or claims that are not in the brochure.
import course1 from '../assets/photos/course-1.jpg';
import course2 from '../assets/photos/course-2.jpg';
import course3 from '../assets/photos/course-3.jpg';
import course4 from '../assets/photos/course-4.jpg';
import course5 from '../assets/photos/course-5.jpg';
import course6 from '../assets/photos/course-6.jpg';
import course7 from '../assets/photos/course-7.jpg';

export type Course = {
    number: number;
    name: string;
    about: string;
    duration: string;
    price: string;
    taught: string[];
    note?: string;
    photo: string;
    pos: string;
    alt: string;
    span: 's7' | 's5' | 's4';
    featured?: boolean;
};

export const COURSES: Course[] = [
    {
        number: 1, span: 's7',
        name: 'Salon Intensive Cut & Colour',
        about: 'A focused programme for working hairdressers who want to sharpen cutting and colouring in one stretch. Precise, repeatable cutting methods and a solid grasp of colour, practised on models every day.',
        duration: '3 days', price: '₹30,000',
        taught: [
            'Precision cutting and colouring techniques',
            'Creative cutting: disconnection, freehand and modern sectioning',
            'Colour chart theory',
            'Total, partial and combination colour techniques',
            'Demonstrations plus daily hands-on work sessions',
        ],
        note: 'For qualified or experienced hairdressers.',
        photo: course1,
        pos: '50% 10%',
        alt: 'Model with long wavy hair wearing a fur coat, from the Academy collection',
    },
    {
        number: 2, span: 's5',
        name: 'Express Colour',
        about: 'A short, fast course on colour that works in a busy salon. Quick highlighting and balayage methods that give natural depth and a soft blend without long appointments.',
        duration: '3 days', price: '₹25,000',
        taught: [
            'Highlighting and modern balayage techniques',
            'Precision foil placement for rapid highlighting',
            'Seamless balayage blending',
            'Dimensional, multi-tonal effects done quickly',
            'Techniques for a fast-paced salon',
        ],
        note: 'For hair professionals expanding their skill set.',
        photo: course2,
        pos: '50% 22%',
        alt: 'Model with glossy brunette colour work',
    },
    {
        number: 3, span: 's5',
        name: 'Texture / Updos',
        about: 'Work confidently with wavy and curly hair, and finish it as an updo. Learn how texture changes cutting, balance and shape, and how to section, pin and finish an updo that respects natural movement.',
        duration: '3 days', price: '₹20,000',
        taught: [
            'Mastery of textured hair',
            'Modern ways of working with naturally wavy and curly hair',
            'Precision techniques combined with collection techniques',
            'Modern balances and proportions',
            'Updos: sectioning, pinning and finishing, with hands-on practice',
        ],
        photo: course3,
        pos: '70% 20%',
        alt: 'Stylist finishing a textured copper crop in the salon',
    },
    {
        number: 4, span: 's7', featured: true,
        name: 'Photographic / Editorial with Florian Hurel',
        about: 'Learn how hair is created for the camera. See how a look is planned and styled for a shoot, how to work with a team on set, and how salon skills adapt to images. You finish with a photograph of your own work.',
        duration: '3 days', price: '₹1,50,000',
        taught: [
            'Image creation and the editorial process',
            'Salon-to-session versatility',
            'Backstage secrets of camera-ready hair',
            'Practical styling combined with image-making',
            'Ends with your own editorial photograph',
        ],
        note: 'Led by Florian Hurel.',
        photo: course4,
        pos: '50% 12%',
        alt: 'Florian Hurel styling a client in the salon',
    },
    {
        number: 5, span: 's4',
        name: 'Collection by FH Team',
        about: 'A first look at the Academy\'s newest work. The creative team presents the season\'s cut and colour ideas on models, explains the thinking behind them, and guides you through trying the techniques.',
        duration: '3 days', price: '₹75,000',
        taught: [
            'The latest collection, presented by the creative team',
            'Model presentations and lectures',
            'Guided work sessions and demonstrations',
            'Both cut and colour',
            'Interactive: ask the team questions throughout',
        ],
        note: 'For advanced learners.',
        photo: course5,
        pos: '50% 42%',
        alt: 'Four editorial looks from the FH collection',
    },
    {
        number: 6, span: 's4',
        name: 'Barbering',
        about: 'Modern barbering that gives short hair, fades and finishing the same care as long hair. Blend with clippers and scissors, shape for each client\'s head and hair type, and finish with a clean, confident style.',
        duration: '3 days', price: '₹25,000',
        taught: [
            'Inclusive, gender-neutral barbering for all hair types',
            'Precision cutting',
            'Fading with scissors and clippers together',
            'Advanced styling techniques',
            'Classic barbering principles: suitability, control and finish',
        ],
        note: 'Open to all experience levels. In-person, hands-on training.',
        photo: course6,
        pos: '50% 22%',
        alt: 'Close-up of clipper work on a fade',
    },
    {
        number: 7, span: 's4',
        name: 'Self Grooming Class',
        about: 'A practical class on personal grooming and presentation. Learn what suits your face shape, hair, skin and style, and how to keep a clean, polished look every day, with hands-on guidance from the Academy team.',
        duration: '3 days', price: '₹10,000',
        taught: [
            'Hair: the right cut and daily styling for your face shape and hair type',
            'A simple daily routine',
            'Dress, colour, posture and first impressions',
        ],
        note: 'Open to everyone. No experience needed.',
        photo: course7,
        pos: '50% 30%',
        alt: 'Two models in an editorial outdoor portrait',
    },
];
