# Fragment Fabric Website

A modern, minimal website for Fragment Fabric creative studio, inspired by contemporary web design aesthetics.

## Features

- **Modern Design**: Clean, minimal aesthetic with smooth animations
- **Responsive Layout**: Fully responsive design that works on all devices
- **Smooth Scrolling**: Elegant page transitions and scroll animations
- **Interactive Elements**: Hover effects, parallax scrolling, and custom cursor
- **Service Showcase**: Dedicated sections for Motion Design, 3D Modeling, and Video Production
- **Portfolio Grid**: Dynamic work showcase with overlay effects
- **Contact Form**: Interactive contact form with floating labels
- **Performance Optimized**: Fast loading with CSS animations and Intersection Observer API

## Sections

1. **Hero Section**: Eye-catching hero with animated title and scroll indicator
2. **Services**: Three main service offerings with detailed descriptions
3. **About**: Company information with animated statistics
4. **Work**: Portfolio grid showcasing projects
5. **Contact**: Contact information and interactive form
6. **Footer**: Site navigation and copyright information

## Technology Stack

- **HTML5**: Semantic markup
- **CSS3**: Modern CSS with custom properties, Grid, and Flexbox
- **Vanilla JavaScript**: No dependencies for fast loading
- **Intersection Observer API**: For scroll-triggered animations
- **CSS Animations**: Smooth, performant animations

## Customization

### Colors
Edit the CSS variables in `styles.css`:
```css
:root {
    --color-bg: #0a0a0a;
    --color-text: #ffffff;
    --color-text-secondary: #a0a0a0;
    --color-accent: #6366f1;
    --color-accent-hover: #4f46e5;
}
```

### Content
- Update text content in `index.html`
- Replace gradient backgrounds in the work section with actual project images
- Modify service descriptions and company information

### Form Integration
To make the contact form functional:
1. Add a backend endpoint (e.g., PHP, Node.js)
2. Update the form submission handler in `script.js`
3. Or integrate with services like Formspree, Netlify Forms, or EmailJS

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)
- Mobile browsers

## Performance Tips

- Replace placeholder gradients with optimized images (WebP format recommended)
- Lazy load images for better performance
- Minify CSS and JavaScript for production
- Consider using a CDN for assets

## Deployment

Simply upload the files to any web hosting service:
- Netlify (drag & drop)
- Vercel
- GitHub Pages
- Traditional web hosting

## License

All rights reserved - Fragment Fabric © 2024

## Contact

Fragment Fabric
- Email: fragmentfabric@gmail.com
- Phone: +359 882 814 412
- Location: Kazanlak, Bulgaria
