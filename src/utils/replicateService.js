const Replicate = require('replicate');

class ReplicateService {
  constructor() {
    this.replicate = new Replicate({
      auth: process.env.REPLICATE_API_TOKEN,
    });
  }

  /**
   * Genera anuncios para productos usando el modelo específico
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

      // Mapear estilos a prompts específicos para anuncios de productos
      const stylePrompts = {
        'moderno': 'modern minimalist ad design, clean lines, white background, professional product photography, ecommerce style',
        'elegante': 'elegant luxury product advertisement, gold accents, marble background, high-end commercial photography',
        'colorido': 'colorful vibrant product ad, gradient background, playful composition, eye-catching marketing material',
        'natural': 'natural organic product advertisement, wood texture, plants, eco-friendly, sustainable branding',
        'lujo': 'luxury premium product ad, black background, dramatic lighting, high-end commercial photography'
      };

      // Mapear públicos objetivos para marketing
      const audiencePrompts = {
        'jovenes': 'targeted at young adults 18-25, trendy, social media advertisement, Instagram style',
        'adultos': 'targeted at adults 25-45, sophisticated, professional marketing, LinkedIn style',
        'familias': 'family-friendly advertisement, warm, inviting, trustworthy, Facebook family audience',
        'profesionales': 'corporate advertisement, professional, trustworthy, business-oriented marketing',
        'general': 'appealing to general audience, versatile marketing material'
      };

      // Mapear tamaños de anuncios
      const sizeDimensions = {
        'instagram': { width: 1080, height: 1080, aspect_ratio: "1:1" },
        'facebook': { width: 1200, height: 630, aspect_ratio: "1.91:1" },
        'stories': { width: 1080, height: 1920, aspect_ratio: "9:16" },
        'twitter': { width: 1200, height: 675, aspect_ratio: "16:9" },
        'custom': { width: 1024, height: 1024, aspect_ratio: "1:1" }
      };

      const dimensions = sizeDimensions[size] || sizeDimensions['instagram'];
      
      // Crear el prompt combinado para anuncios de productos
      const prompt = `Create a professional product advertisement for e-commerce and social media. 
      Style: ${stylePrompts[style]}. 
      Target audience: ${audiencePrompts[audience]}. 
      The ad should be high quality, commercial photography style, with professional lighting and composition. 
      Include the product prominently in the image. 
      Aspect ratio: ${dimensions.aspect_ratio}.`;

      console.log(`Generando anuncios con prompt: ${prompt}`);
      console.log(`Usando imagen: ${imageUrl}`);
      console.log(`Dimensiones: ${dimensions.width}x${dimensions.height}`);

      // Usar el modelo específico pipeline-examples/ads-for-products
      // Basado en la documentación del modelo, ajustamos los parámetros
      const input = {
        image: imageUrl,
        prompt: prompt,
        num_outputs: Math.min(numPhotos, 4), // Máximo 4 por seguridad y costo
        guidance_scale: 7.5,
        num_inference_steps: 50,
        negative_prompt: "blurry, low quality, watermark, text, logo, ugly, deformed, bad anatomy, extra limbs, disfigured",
        width: dimensions.width,
        height: dimensions.height
      };

      console.log("Input para Replicate:", JSON.stringify(input, null, 2));

      try {
        // Ejecutar el modelo específico de ads-for-products
        const output = await this.replicate.run(
          "pipeline-examples/ads-for-products:c8a86b8ed6f9290990d161d1e9c8b5302a6c8d9b3f0c3c9a6f9e8c8c7d7d7d7d", // Versión específica del modelo
          { input }
        );

        console.log("Output de Replicate recibido:", output);

        // Si solo se genera una imagen, convertir a array
        const images = Array.isArray(output) ? output : [output];
        
        if (images.length === 0) {
          throw new Error("No se generaron imágenes");
        }

        console.log(`Se generaron ${images.length} imágenes exitosamente`);
        return images;
      } catch (replicateError) {
        console.error("Error específico de Replicate API:", replicateError);
        
        // Si falla el modelo específico, intentar con un modelo alternativo
        console.log("Intentando con modelo alternativo...");
        
        const fallbackOutput = await this.replicate.run(
          "stability-ai/stable-diffusion:db21e45d3f7023abc2a46ee38a23973f6dce16bb082a930b0c49861f96d1e5bf",
          {
            input: {
              prompt: prompt,
              negative_prompt: "blurry, low quality, watermark, text, logo, ugly, deformed",
              width: dimensions.width,
              height: dimensions.height,
              num_outputs: Math.min(numPhotos, 4),
              guidance_scale: 7.5,
              num_inference_steps: 50
            }
          }
        );
        
        return Array.isArray(fallbackOutput) ? fallbackOutput : [fallbackOutput];
      }
    } catch (error) {
      console.error('Error en ReplicateService:', error);
      throw new Error(`Error al generar anuncios: ${error.message}`);
    }
  }

  /**
   * Calcula el costo de generación en centavos
   * @param {number} numPhotos - Número de fotos
   * @returns {number} - Costo en centavos
   */
  calculateCost(numPhotos) {
    // Según tu modelo: $0.17 por generación en Replicate
    // 10 estrellas = $0.80 = 1 foto
    const costPerPhoto = 17; // centavos
    return numPhotos * costPerPhoto;
  }

  /**
   * Verifica que la API key sea válida
   */
  async verifyApiKey() {
    try {
      // Intentar hacer una llamada simple para verificar la API key
      await this.replicate.models.get("pipeline-examples/ads-for-products");
      return true;
    } catch (error) {
      console.error("Error verificando API key:", error);
      return false;
    }
  }
}

module.exports = new ReplicateService();