const Replicate = require('replicate');

class ReplicateService {
  constructor() {
    this.replicate = new Replicate({
      auth: process.env.REPLICATE_API_TOKEN,
    });
  }

  /**
   * Genera diseños para productos
   * @param {string} imageUrl - URL de la imagen del producto
   * @param {object} options - Opciones de generación
   * @returns {Promise<Array<string>>} - URLs de las imágenes generadas
   */
  async generateProductDesigns(imageUrl, options) {
    try {
      const {
        style = 'moderno',
        audience = 'general',
        numPhotos = 1,
        size = 'instagram'
      } = options;

      // Mapear estilos a prompts de Stable Diffusion
      const stylePrompts = {
        'moderno': 'modern minimalist design, clean lines, white background, professional product photography',
        'elegante': 'elegant luxury design, gold accents, marble background, high-end product photography',
        'colorido': 'colorful vibrant design, gradient background, playful composition, eye-catching',
        'natural': 'natural organic design, wood texture, plants, eco-friendly, sustainable',
        'lujo': 'luxury premium design, black background, dramatic lighting, high-end'
      };

      // Mapear públicos objetivos
      const audiencePrompts = {
        'jovenes': 'targeted at young adults, trendy, social media ready',
        'adultos': 'targeted at adults, sophisticated, professional',
        'familias': 'family-friendly, warm, inviting, trustworthy',
        'profesionales': 'corporate, professional, trustworthy, business-oriented',
        'general': 'appealing to general audience, versatile'
      };

      // Mapear tamaños a dimensiones
      const sizeDimensions = {
        'instagram': '1080x1080',
        'facebook': '1200x630',
        'stories': '1080x1920',
        'twitter': '1200x675',
        'custom': '1024x1024'
      };

      const prompt = `Professional product photo for e-commerce, ${stylePrompts[style]}, ${audiencePrompts[audience]}, high quality, 8k, detailed`;
      const negativePrompt = 'blurry, low quality, watermark, text, logo, ugly, deformed';
      const dimensions = sizeDimensions[size] || '1024x1024';

      // Usar Stable Diffusion para generación
      const output = await this.replicate.run(
        "stability-ai/stable-diffusion:db21e45d3f7023abc2a46ee38a23973f6dce16bb082a930b0c49861f96d1e5bf",
        {
          input: {
            prompt: prompt,
            negative_prompt: negativePrompt,
            width: parseInt(dimensions.split('x')[0]),
            height: parseInt(dimensions.split('x')[1]),
            num_outputs: Math.min(numPhotos, 4), // Máximo 4 por seguridad
            guidance_scale: 7.5,
            num_inference_steps: 50
          }
        }
      );

      // Si solo se genera una imagen, convertir a array
      return Array.isArray(output) ? output : [output];
    } catch (error) {
      console.error('Error en ReplicateService:', error);
      throw new Error(`Error al generar diseños: ${error.message}`);
    }
  }

  /**
   * Calcula el costo de generación en centavos
   * @param {number} numPhotos - Número de fotos
   * @returns {number} - Costo en centavos
   */
  calculateCost(numPhotos) {
    // $0.17 por generación en Replicate
    // 10 estrellas = $0.80 = 1 foto
    const costPerPhoto = 17; // centavos
    return numPhotos * costPerPhoto;
  }
}

module.exports = new ReplicateService();