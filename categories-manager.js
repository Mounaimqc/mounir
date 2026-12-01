/**
 * Wahbi Zoghbi - Categories Manager
 * Handles Add, Edit, Delete of Product Categories with Firestore & Cloudinary
 * Synchronizes category selects across Admin Dashboard and Products Management
 */

import { collection, doc, onSnapshot } 
    from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "./firebase-config.js";
import { 
    getCategories, 
    addCategory, 
    updateCategory, 
    deleteCategory, 
    uploadImage, 
    DEFAULT_CATEGORIES,
    CATEGORIES_DOC_ID
} from "./db-service.js";

let allCategories = [];
let productCategoryCounts = {};
let catImageMode = 'url';

// ==========================================
// 🔔 NOTIFICATION HELPER
// ==========================================
function notify(message, type = 'success') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
    } else if (typeof window.showNotification === 'function') {
        window.showNotification(message, type);
    } else {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i> <span>${message}</span>`;
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// ==========================================
// 🔄 REAL-TIME SYNCHRONIZATION
// ==========================================

export function initCategoriesManager() {
    listenToCategories();
    listenToProductCounts();
    setupCategoryFormUI();
}

function listenToCategories() {
    try {
        const configRef = doc(db, "produits", CATEGORIES_DOC_ID);
        onSnapshot(configRef, async (docSnap) => {
            if (!docSnap.exists() || !Array.isArray(docSnap.data().items)) {
                // Seed default categories if not yet initialized
                allCategories = await getCategories();
            } else {
                const items = docSnap.data().items || [];
                allCategories = items
                    .map((c, idx) => ({
                        id: c.id || `cat_${idx}`,
                        name: c.name || "",
                        image: c.image || "",
                        description: c.description || ""
                    }))
                    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            }
            updateCategoriesUI();
            syncCategorySelects();
        }, (error) => {
            console.error("❌ Erreur listener categories:", error);
            // Fallback
            allCategories = [...DEFAULT_CATEGORIES].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            updateCategoriesUI();
            syncCategorySelects();
        });
    } catch (err) {
        console.error("❌ Impossible d'initialiser onSnapshot categories:", err);
    }
}

function listenToProductCounts() {
    try {
        const prodCol = collection(db, "produits");
        onSnapshot(prodCol, (snapshot) => {
            productCategoryCounts = {};
            snapshot.forEach(docSnap => {
                const prod = docSnap.data();
                if (docSnap.id === CATEGORIES_DOC_ID || prod.isSystemConfig) return;
                const cat = prod.category || 'Autre';
                productCategoryCounts[cat] = (productCategoryCounts[cat] || 0) + 1;
            });
            updateCategoriesUI();
        }, (err) => {
            console.warn("⚠️ Listener product counts:", err);
        });
    } catch (err) {
        console.warn("⚠️ Error listening to products:", err);
    }
}

// ==========================================
// 🎨 UI RENDERING & MODAL
// ==========================================

export function openCategoriesModal() {
    const modal = document.getElementById('categoriesModal');
    if (!modal) return;
    
    toggleCategoryForm(false);
    updateCategoriesUI();
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

export function closeCategoriesModal() {
    const modal = document.getElementById('categoriesModal');
    if (!modal) return;
    
    modal.classList.remove('active');
    document.body.style.overflow = '';
    toggleCategoryForm(false);
}

function updateCategoriesUI() {
    const tbody = document.getElementById('categoriesTableBody');
    const badge = document.getElementById('catCountBadge');
    
    if (badge) {
        const count = allCategories.length;
        badge.textContent = `${count} catégorie${count > 1 ? 's' : ''}`;
    }

    if (!tbody) return;

    const searchTerm = document.getElementById('catSearchInput')?.value.toLowerCase().trim() || '';
    const filtered = allCategories.filter(c => 
        (c.name || '').toLowerCase().includes(searchTerm) || 
        (c.description || '').toLowerCase().includes(searchTerm)
    );

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 30px; color: var(--text-light);">
                    ${searchTerm ? 'Aucune catégorie ne correspond à votre recherche.' : 'Aucune catégorie enregistrée.'}
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(cat => {
        const count = productCategoryCounts[cat.name] || 0;
        const imgDisplay = cat.image ? 
            `<img src="${cat.image}" alt="${cat.name}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 6px; border: 1px solid var(--border); background: #000;" onerror="this.onerror=null; this.src='logo.jpeg';">` :
            `<div style="width: 40px; height: 40px; border-radius: 6px; background: rgba(220, 20, 60, 0.1); color: var(--primary); display: flex; align-items: center; justify-content: center; font-size: 1rem;"><i class="fa-solid fa-tag"></i></div>`;

        return `
            <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;">
                <td style="padding: 10px 14px; vertical-align: middle;">${imgDisplay}</td>
                <td style="padding: 10px 14px; vertical-align: middle;">
                    <div style="font-weight: 600; color: var(--text); font-size: 0.9rem;">${escapeHtml(cat.name)}</div>
                    ${cat.description ? `<div style="font-size: 0.75rem; color: var(--text-light); max-width: 320px; white-space: normal; line-height: 1.2; margin-top: 2px;">${escapeHtml(cat.description)}</div>` : ''}
                </td>
                <td style="padding: 10px 14px; vertical-align: middle;">
                    <span style="display: inline-block; font-size: 0.75rem; padding: 3px 8px; border-radius: 12px; background: ${count > 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.05)'}; color: ${count > 0 ? 'var(--success)' : 'var(--text-light)'}; font-weight: 600;">
                        ${count} produit${count > 1 ? 's' : ''}
                    </span>
                </td>
                <td style="padding: 10px 14px; vertical-align: middle; text-align: right; white-space: nowrap;">
                    <button type="button" class="icon-btn" onclick="window.editCategory('${cat.id}')" title="Modifier" style="display: inline-flex; margin-right: 4px;">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button type="button" class="icon-btn delete" onclick="window.deleteCategoryAction('${cat.id}')" title="Supprimer" style="display: inline-flex;">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

export function filterCategoriesList() {
    updateCategoriesUI();
}

// ==========================================
// 📝 FORM CONTROLS (Add / Edit)
// ==========================================

export function toggleCategoryForm(show = true, catData = null) {
    const container = document.getElementById('categoryFormContainer');
    const title = document.getElementById('categoryFormTitle');
    const nameInput = document.getElementById('categoryNameInput');
    const descInput = document.getElementById('categoryDescInput');
    const urlInput = document.getElementById('categoryImageUrlInput');
    const fileInput = document.getElementById('categoryImageFileInput');
    const editIdInput = document.getElementById('categoryEditId');
    const oldNameInput = document.getElementById('categoryOldName');
    const previewContainer = document.getElementById('catImagePreviewContainer');
    const previewImg = document.getElementById('catPreviewImg');
    const submitBtn = document.getElementById('btnSaveCategorySubmit');

    if (!container) return;

    if (!show) {
        container.style.display = 'none';
        resetCategoryForm();
        return;
    }

    container.style.display = 'block';

    if (catData) {
        // Edit mode
        title.innerHTML = '<i class="fa-solid fa-pen-to-square" style="color: var(--warning);"></i> Modifier la catégorie';
        editIdInput.value = catData.id || '';
        oldNameInput.value = catData.name || '';
        nameInput.value = catData.name || '';
        descInput.value = catData.description || '';
        urlInput.value = catData.image || '';
        
        if (catData.image) {
            setCatImageMode('url');
            if (previewContainer && previewImg) {
                previewImg.src = catData.image;
                previewContainer.style.display = 'block';
            }
        } else {
            setCatImageMode('url');
            if (previewContainer) previewContainer.style.display = 'none';
        }

        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Mettre à jour';
    } else {
        // Add mode
        title.innerHTML = '<i class="fa-solid fa-circle-plus" style="color: var(--primary);"></i> Ajouter une catégorie';
        resetCategoryForm();
        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Ajouter la catégorie';
    }

    nameInput.focus();
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetCategoryForm() {
    const form = document.getElementById('categoryForm');
    if (form) form.reset();
    
    document.getElementById('categoryEditId').value = '';
    document.getElementById('categoryOldName').value = '';
    document.getElementById('categoryImageFinal').value = '';
    
    const previewContainer = document.getElementById('catImagePreviewContainer');
    if (previewContainer) previewContainer.style.display = 'none';
    const previewImg = document.getElementById('catPreviewImg');
    if (previewImg) previewImg.src = '';

    setCatImageMode('url');
}

export function setCatImageMode(mode) {
    catImageMode = mode;
    const btnUrl = document.getElementById('catImageModeUrl');
    const btnUpload = document.getElementById('catImageModeUpload');
    const urlContainer = document.getElementById('catImageUrlContainer');
    const uploadContainer = document.getElementById('catImageUploadContainer');

    if (!btnUrl || !btnUpload) return;

    if (mode === 'url') {
        btnUrl.className = 'btn btn-primary';
        btnUpload.className = 'btn btn-outline';
        if (urlContainer) urlContainer.style.display = 'block';
        if (uploadContainer) uploadContainer.style.display = 'none';
    } else {
        btnUpload.className = 'btn btn-primary';
        btnUrl.className = 'btn btn-outline';
        if (urlContainer) urlContainer.style.display = 'none';
        if (uploadContainer) uploadContainer.style.display = 'block';
    }
}

function setupCategoryFormUI() {
    const fileInput = document.getElementById('categoryImageFileInput');
    const previewContainer = document.getElementById('catImagePreviewContainer');
    const previewImg = document.getElementById('catPreviewImg');

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    if (previewImg) previewImg.src = event.target.result;
                    if (previewContainer) previewContainer.style.display = 'block';
                };
                reader.readAsDataURL(file);
            } else {
                if (previewContainer) previewContainer.style.display = 'none';
            }
        });
    }

    const urlInput = document.getElementById('categoryImageUrlInput');
    if (urlInput) {
        urlInput.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (val && previewImg && previewContainer) {
                previewImg.src = val;
                previewContainer.style.display = 'block';
            }
        });
    }
}

// ==========================================
// 💾 SAVE / EDIT / DELETE ACTIONS
// ==========================================

export async function handleCategorySubmit(e) {
    if (e) e.preventDefault();

    const submitBtn = document.getElementById('btnSaveCategorySubmit');
    const originalText = submitBtn ? submitBtn.innerHTML : 'Enregistrer';

    try {
        const id = document.getElementById('categoryEditId')?.value.trim();
        const oldName = document.getElementById('categoryOldName')?.value.trim();
        const name = document.getElementById('categoryNameInput')?.value.trim();
        const description = document.getElementById('categoryDescInput')?.value.trim();

        if (!name) {
            notify("Le nom de la catégorie est obligatoire.", "error");
            return;
        }

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Enregistrement...';
        }

        let imageUrl = '';
        if (catImageMode === 'upload') {
            const file = document.getElementById('categoryImageFileInput')?.files[0];
            if (file) {
                notify("📤 Upload de l'image de catégorie...", "info");
                imageUrl = await uploadImage(file, 'wahbi-zoghbi/categories');
            } else {
                imageUrl = document.getElementById('categoryImageUrlInput')?.value.trim() || '';
            }
        } else {
            imageUrl = document.getElementById('categoryImageUrlInput')?.value.trim() || '';
        }

        if (id) {
            // Update existing
            await updateCategory(id, { name, description, image: imageUrl }, oldName);
            notify(`✅ Catégorie "${name}" mise à jour avec succès!`, "success");
        } else {
            // Add new
            await addCategory({ name, description, image: imageUrl });
            notify(`✅ Catégorie "${name}" créée avec succès!`, "success");
        }

        toggleCategoryForm(false);

    } catch (err) {
        console.error("❌ Erreur enregistrement catégorie:", err);
        notify(err.message || "Erreur lors de l'enregistrement de la catégorie", "error");
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    }
}

export function editCategory(id) {
    const cat = allCategories.find(c => c.id === id);
    if (!cat) {
        notify("Catégorie introuvable.", "error");
        return;
    }
    toggleCategoryForm(true, cat);
}

export async function deleteCategoryAction(id) {
    const cat = allCategories.find(c => c.id === id);
    if (!cat) return;

    const count = productCategoryCounts[cat.name] || 0;
    let confirmMsg = `Voulez-vous vraiment supprimer la catégorie "${cat.name}" ?`;
    if (count > 0) {
        confirmMsg = `⚠️ Attention : ${count} produit(s) sont classés dans "${cat.name}".\nSi vous supprimez cette catégorie, ces produits seront automatiquement réaffectés à la catégorie "Autre".\n\nVoulez-vous continuer ?`;
    }

    if (!confirm(confirmMsg)) return;

    try {
        notify(`Suppression de "${cat.name}"...`, "info");
        await deleteCategory(id, cat.name);
        notify(`✅ Catégorie "${cat.name}" supprimée avec succès!`, "success");
    } catch (err) {
        console.error("❌ Erreur suppression catégorie:", err);
        notify(`Erreur lors de la suppression : ${err.message}`, "error");
    }
}

// ==========================================
// 🔄 SYNCHRONIZE DROPDOWNS ACROSS PAGES
// ==========================================

export function syncCategorySelects() {
    const selectIds = ['productCategory', 'filterCategory', 'editProductCategory'];

    selectIds.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (!select) return;

        const currentValue = select.value;
        const isFilter = selectId === 'filterCategory';

        let html = isFilter ? 
            `<option value="">Toutes les catégories</option>` : 
            `<option value="">Sélectionner une catégorie...</option>`;

        allCategories.forEach(cat => {
            html += `<option value="${escapeHtml(cat.name)}">${escapeHtml(cat.name)}</option>`;
        });

        // Ensure "Autre" option is present
        const hasAutre = allCategories.some(c => (c.name || '').toLowerCase() === 'autre');
        if (!hasAutre && !isFilter) {
            html += `<option value="Autre">Autre</option>`;
        }

        select.innerHTML = html;

        // Restore previous selection if still existing
        if (currentValue) {
            select.value = currentValue;
        }
    });
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ==========================================
// 🌐 GLOBAL WINDOW EXPORTS FOR HTML ONCLICK
// ==========================================
window.openCategoriesModal = openCategoriesModal;
window.closeCategoriesModal = closeCategoriesModal;
window.toggleCategoryForm = toggleCategoryForm;
window.setCatImageMode = setCatImageMode;
window.handleCategorySubmit = handleCategorySubmit;
window.editCategory = editCategory;
window.deleteCategoryAction = deleteCategoryAction;
window.filterCategoriesList = filterCategoriesList;

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCategoriesManager);
} else {
    initCategoriesManager();
}
