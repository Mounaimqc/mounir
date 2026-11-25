/**
 * Wahbi Zoghbi - Database Service
 * Firebase Firestore + Cloudinary Integration
 * @version 1.0.0
 */

import {
    collection, addDoc, getDocs, doc, updateDoc, deleteDoc,
    query, orderBy, where, serverTimestamp, setDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "./firebase-config.js";

// ============================================
// ☁️ CLOUDINARY IMAGE UPLOAD
// ============================================

/**
 * Upload image to Cloudinary using unsigned preset
 * @param {File} file - The image file to upload
 * @param {string} folder - Optional folder name in Cloudinary
 * @returns {Promise<string>} - Secure URL of the uploaded image
 */
export async function uploadImage(file, folder = 'wahbi-zoghbi') {
    if (!file) return null;
    
    // ✅ Validate file type and size
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    if (!validTypes.includes(file.type)) {
        throw new Error('Format non supporté. Utilisez JPG, PNG ou WebP.');
    }
    if (file.size > maxSize) {
        throw new Error('Image trop lourde. Maximum 5Mo.');
    }

    // ⚙️ Cloudinary Configuration (Same as Phone Haven)
    const CLOUD_NAME = "dy7bererc";
    const UPLOAD_PRESET = "BladiShop";

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);
    if (folder) formData.append("folder", folder);

    try {
        console.log(`☁️ Cloudinary: Upload de ${file.name}...`);
        
        const response = await fetch(
            `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
            { method: "POST", body: formData }
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `Erreur HTTP ${response.status}`);
        }

        const data = await response.json();
        console.log("✅ Cloudinary: Upload réussi:", data.secure_url);
        return data.secure_url;
        
    } catch (err) {
        console.error("❌ Cloudinary Error:", err.message);
        throw new Error(`Échec de l'upload: ${err.message}`);
    }
}

// ============================================
// 📦 PRODUCTS SERVICE
// ============================================

/**
 * Add new product to Firestore
 * @param {Object} product - Product data object
 * @returns {Promise<string>} - Document ID
 */
export async function addProduct(product) {
    try {
        const newProduct = {
            ...product,
            dateAdded: serverTimestamp(),
            quantity: product.quantity || 0,
            flavors: product.flavors || [],
            views: 0,
            sold: 0
        };
        const docRef = await addDoc(collection(db, "produits"), newProduct);
        console.log("✅ Product added:", docRef.id);
        return docRef.id;
    } catch (error) {
        console.error("❌ Error adding product:", error);
        throw error;
    }
}

/**
 * Get all products from Firestore
 * @returns {Promise<Array>} - Array of products
 */
export async function getProducts() {
    try {
        const q = query(collection(db, "produits"), orderBy("dateAdded", "desc"));
        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("❌ Error fetching products:", error);
        throw error;
    }
}

/**
 * Update existing product
 * @param {string} id - Product document ID
 * @param {Object} data - Fields to update
 */
export async function updateProduct(id, data) {
    try {
        await updateDoc(doc(db, "produits", id), {
            ...data,
            updatedAt: serverTimestamp()
        });
        console.log("✅ Product updated:", id);
    } catch (error) {
        console.error("❌ Error updating product:", error);
        throw error;
    }
}

/**
 * Delete product from Firestore
 * @param {string} id - Product document ID
 */
export async function deleteProduct(id) {
    try {
        await deleteDoc(doc(db, "produits", id));
        console.log("✅ Product deleted:", id);
    } catch (error) {
        console.error("❌ Error deleting product:", error);
        throw error;
    }
}

/**
 * Get product by ID
 * @param {string} id - Product document ID
 * @returns {Promise<Object|null>}
 */
export async function getProductById(id) {
    try {
        const docRef = doc(db, "produits", id);
        const snapshot = await getDocs(docRef);
        if (snapshot.exists()) {
            return { id: snapshot.id, ...snapshot.data() };
        }
        return null;
    } catch (error) {
        console.error("❌ Error fetching product:", error);
        throw error;
    }
}

// ============================================
// 📁 CATEGORIES SERVICE
// ============================================

export const DEFAULT_CATEGORIES = [
    { name: "Protéines whey", image: "https://goldenbody.dz/web/image/product.public.category/54/image_1920", description: "Protéines de qualité supérieure" },
    { name: "Masse / Gainer", image: "https://goldenbody.dz/web/image/product.public.category/42/image_1920", description: "Prenez du muscle rapidement" },
    { name: "Acide aminé", image: "https://goldenbody.dz/web/image/product.public.category/38/image_1920", description: "Récupération et acides aminés essentiels" },
    { name: "Force / Energie", image: "https://goldenbody.dz/web/image/product.public.category/54/image_1920", description: "Boostez vos performances et votre énergie" },
    { name: "Brûleur de graisse", image: "https://www.nutrition87.com/images/pages/bruleur-2.jpg", description: "Atteignez vos objectifs minceur et définition" },
    { name: "Autre", image: "", description: "Autres produits et accessoires" }
];

/**
 * Get all categories from Firestore (seeds defaults if collection is empty)
 * @returns {Promise<Array>} - Array of categories
 */
export async function getCategories() {
    try {
        let snapshot;
        try {
            const q = query(collection(db, "categories"), orderBy("name", "asc"));
            snapshot = await getDocs(q);
        } catch (e) {
            snapshot = await getDocs(collection(db, "categories"));
        }

        if (snapshot.empty) {
            console.log("ℹ️ Initialisation des catégories par défaut dans Firestore...");
            const seeded = [];
            for (const cat of DEFAULT_CATEGORIES) {
                try {
                    const docRef = await addDoc(collection(db, "categories"), {
                        ...cat,
                        createdAt: serverTimestamp()
                    });
                    seeded.push({ id: docRef.id, ...cat });
                } catch (addErr) {
                    console.warn("Erreur ajout catégorie par défaut:", addErr);
                }
            }
            return seeded.length > 0 ? seeded : DEFAULT_CATEGORIES.map((c, i) => ({ id: `default-${i}`, ...c }));
        }

        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } catch (error) {
        console.error("❌ Erreur getCategories:", error);
        return DEFAULT_CATEGORIES.map((c, i) => ({ id: `default-${i}`, ...c }));
    }
}

/**
 * Add a new category
 * @param {Object} category - { name, image, description }
 * @returns {Promise<string>} - Document ID
 */
export async function addCategory(category) {
    if (!category.name || !category.name.trim()) {
        throw new Error("Le nom de la catégorie est requis");
    }

    const trimmedName = category.name.trim();

    // Check if category already exists
    const existingCategories = await getCategories();
    const duplicate = existingCategories.find(c => c.name.toLowerCase() === trimmedName.toLowerCase());
    if (duplicate) {
        throw new Error(`La catégorie "${trimmedName}" existe déjà.`);
    }

    try {
        const docRef = await addDoc(collection(db, "categories"), {
            name: trimmedName,
            image: category.image ? category.image.trim() : "",
            description: category.description ? category.description.trim() : "",
            createdAt: serverTimestamp()
        });
        console.log("✅ Catégorie ajoutée:", docRef.id);
        return docRef.id;
    } catch (error) {
        console.error("❌ Erreur addCategory:", error);
        throw error;
    }
}

/**
 * Update an existing category
 * @param {string} id - Category Document ID
 * @param {Object} data - { name, image, description }
 * @param {string} oldName - Previous category name to update affected products
 */
export async function updateCategory(id, data, oldName = null) {
    if (!data.name || !data.name.trim()) {
        throw new Error("Le nom de la catégorie est requis");
    }

    const trimmedName = data.name.trim();

    try {
        await updateDoc(doc(db, "categories", id), {
            name: trimmedName,
            image: data.image !== undefined ? (data.image ? data.image.trim() : "") : "",
            description: data.description !== undefined ? (data.description ? data.description.trim() : "") : "",
            updatedAt: serverTimestamp()
        });
        console.log("✅ Catégorie mise à jour:", id);

        // If category name was renamed, update all products referencing old name
        if (oldName && oldName !== trimmedName) {
            try {
                const prodQuery = query(collection(db, "produits"), where("category", "==", oldName));
                const prodSnap = await getDocs(prodQuery);
                const updates = prodSnap.docs.map(d => updateDoc(doc(db, "produits", d.id), { category: trimmedName }));
                await Promise.all(updates);
                console.log(`✅ ${updates.length} produit(s) mis à jour vers la catégorie "${trimmedName}"`);
            } catch (prodErr) {
                console.warn("⚠️ Impossible de mettre à jour les produits liés:", prodErr);
            }
        }
    } catch (error) {
        console.error("❌ Erreur updateCategory:", error);
        throw error;
    }
}

/**
 * Delete a category
 * @param {string} id - Category Document ID
 * @param {string} categoryName - Category name to migrate affected products
 */
export async function deleteCategory(id, categoryName = null) {
    try {
        await deleteDoc(doc(db, "categories", id));
        console.log("✅ Catégorie supprimée:", id);

        // Migrate products with this category to 'Autre'
        if (categoryName) {
            try {
                const prodQuery = query(collection(db, "produits"), where("category", "==", categoryName));
                const prodSnap = await getDocs(prodQuery);
                const updates = prodSnap.docs.map(d => updateDoc(doc(db, "produits", d.id), { category: "Autre" }));
                await Promise.all(updates);
                console.log(`✅ ${updates.length} produit(s) reclassé(s) dans 'Autre'`);
            } catch (prodErr) {
                console.warn("⚠️ Impossible de reclasser les produits:", prodErr);
            }
        }
    } catch (error) {
        console.error("❌ Erreur deleteCategory:", error);
        throw error;
    }
}

// ============================================
// 📤 EXPORTS
// ============================================

export default {
    uploadImage,
    addProduct,
    getProducts,
    updateProduct,
    deleteProduct,
    getProductById,
    getCategories,
    addCategory,
    updateCategory,
    deleteCategory,
    DEFAULT_CATEGORIES,
    db
};
