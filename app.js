// FOODSTUFFS - Recipe Management Application

// Database Link
const API_URL = 'https://script.google.com/macros/s/AKfycbzUKRfOoJ_gDm5Q2RUyvBryi-OAnlZiJxn0zAAxubdYTaK1MdvLNcetnxL-aFU92UGmIg/exec';

// --- CONFIGURATION ---
const CREDENTIALS = { username: 'mel', password: 'password123' };

// --- DOM ELEMENTS ---
const DOM = {
    // Views
    loginView: document.getElementById('loginView'),
    homeView: document.getElementById('homeView'),
    addView: document.getElementById('addView'),
    recipeView: document.getElementById('recipeView'),
    listsView: document.getElementById('listsView'),
    listFileView: document.getElementById('listFileView'),
    planView: document.getElementById('planView'),
    // Login
    loginForm: document.getElementById('loginForm'),
    username: document.getElementById('username'),
    password: document.getElementById('password'),
    loginError: document.getElementById('loginError'),
    logoutBtn: document.getElementById('logoutBtn'),
    userNameDisplay: document.getElementById('userNameDisplay'),
    // Home
    recipesGrid: document.getElementById('recipesGrid'),
    emptyState: document.getElementById('emptyState'),
    navButtons: document.querySelectorAll('.nav-btn'),
    // Add Recipe
    addRecipeForm: document.getElementById('addRecipeForm'),
    addIngBtn: document.getElementById('addIngBtn'),
    ingredientsContainer: document.getElementById('ingredientsContainer'),
    // Recipe View
    rv_title: document.getElementById('rv_title'),
    rv_content: document.getElementById('rv_content'),
    rv_editBtn: document.getElementById('rv_editBtn'),
    rv_saveBtn: document.getElementById('rv_saveBtn'),
    rv_cancelBtn: document.getElementById('rv_cancelBtn'),
    rv_addListBtn: document.getElementById('rv_addListBtn'),
    rv_deleteBtn: document.getElementById('rv_deleteBtn'),
    // Lists
    listsGrid: document.getElementById('listsGrid'),
    createListBtn: document.getElementById('createListBtn'),
    listFileTitle: document.getElementById('listFileTitle'),
    listFileContent: document.getElementById('listFileContent'),
    // List Chooser Modal
    listChooser: document.getElementById('listChooser'),
    chooserExisting: document.getElementById('chooserExisting'),
    newListName: document.getElementById('newListName'),
    createAndAddBtn: document.getElementById('createAndAddBtn'),
    cancelChooser: document.getElementById('cancelChooser'),
    // Meal Plan
    weekGrid: document.getElementById('weekGrid'),
    generatePlanBtn: document.getElementById('generatePlanBtn'),
    planCreateListBtn: document.getElementById('planCreateListBtn')
};

// --- STATE ---
let state = {
    recipes: [],
    lists: [],
    currentRecipeId: null,
    currentListId: null,
    currentRecipeBackup: null,
    sessionId: null,
    isLoading: false
};

// ============================================================================
// DATABASE API FUNCTIONS
// ============================================================================

const DB = {
    // Generic API call function
    async call(action, data = {}) {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ action, ...data })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();

            if (!result.success) {
                throw new Error(result.error || 'Operation failed');
            }

            return result;
        } catch (error) {
            console.error('Database error:', error);
            alert(`Database error: ${error.message}\n\nPlease check your internet connection and API configuration.`);
            throw error;
        }
    },

    // Get all recipes
    async getRecipes() {
        const result = await this.call('getRecipes');
        return result.data || [];
    },

    // Save all recipes
    async saveRecipes(recipes) {
        await this.call('saveRecipes', { recipes });
    },

    // Get all shopping lists
    async getLists() {
        const result = await this.call('getLists');
        return result.data || [];
    },

    // Save all shopping lists
    async saveLists(lists) {
        await this.call('saveLists', { lists });
    },

    // Get meal plan for session
    async getPlan(sessionId) {
        const result = await this.call('getPlan', { session: sessionId });
        return result.data;
    },

    // Save meal plan for session
    async savePlan(sessionId, recipes) {
        await this.call('savePlan', { session: sessionId, recipes });
    }
};

// ============================================================================
// UTILITY FUNCTIONS & VIEW MANAGEMENT
// (Auth, Storage, Date, Array Shuffling, and UI Navigation)
// ============================================================================

const Utils = {
    // HTML Escaping
    escape(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    },
    // Date Formatting
    formatDate(date = new Date()) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    },
    // Array Shuffling (Fisher-Yates)
    shuffle(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    },
    // Quantity Parsing and Consolidation
    parseQuantity(qtyStr) {
        if (!qtyStr) return null;
        const str = String(qtyStr).trim();
        const match = str.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
        if (match) {
            return {
                value: parseFloat(match[1]),
                unit: match[2].trim().toLowerCase()
            };
        }
        return null;
    },
    consolidateQuantities(qty1, qty2) {
        if (!qty1) return qty2;
        if (!qty2) return qty1;

        if (String(qty1).includes('+') || String(qty2).includes('+')) {
            return `${qty1} + ${qty2}`;
        }

        const p1 = this.parseQuantity(qty1);
        const p2 = this.parseQuantity(qty2);

        if (p1 && p2 && p1.unit === p2.unit) {
            const sum = p1.value + p2.value;
            return p1.unit ? `${sum} ${p1.unit}` : `${sum}`;
        }

        return `${qty1} + ${qty2}`;
    },
    // Session ID management
    getSessionId() {
        if (!state.sessionId) {
            state.sessionId = sessionStorage.getItem('fs_session') || this.generateSessionId();
            sessionStorage.setItem('fs_session', state.sessionId);
        }
        return state.sessionId;
    },
    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    },
    // Loading indicator
    showLoading(show = true) {
        state.isLoading = show;
        document.body.style.cursor = show ? 'wait' : 'default';
    }
};

const ViewManager = {
    show(viewId) {
        // Hide all views
        Object.values(DOM).forEach(el => {
            if (el && el.classList && el.classList.contains('view')) {
                el.classList.remove('active');
            }
        });

        // Show requested view
        const viewMap = {
            'login': DOM.loginView,
            'home': DOM.homeView,
            'add': DOM.addView,
            'recipe': DOM.recipeView,
            'lists': DOM.listsView,
            'listfile': DOM.listFileView,
            'plan': DOM.planView
        };

        if (viewMap[viewId]) {
            viewMap[viewId].classList.add('active');
        }

        // Update nav buttons
        DOM.navButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewId);
        });
    }
};

const Auth = {
    login(username, password) {
        if (username === CREDENTIALS.username && password === CREDENTIALS.password) {
            sessionStorage.setItem('fs_user', username);
            DOM.userNameDisplay.textContent = username;
            RecipeManager.renderHome();
            ViewManager.show('home');
            return true;
        }
        return false;
    },
    logout() {
        sessionStorage.removeItem('fs_user');
        sessionStorage.removeItem('fs_session');
        state.sessionId = null;
        ViewManager.show('login');
    },
    checkAuth() {
        const user = sessionStorage.getItem('fs_user');
        if (user) {
            DOM.userNameDisplay.textContent = user;
            RecipeManager.renderHome();
            ViewManager.show('home');
        } else {
            ViewManager.show('login');
        }
    }
};

// ----------------------------------------------------------------------------

// ============================================================================
// SUCCESS CRITERION 1 & 2: Add, View, Edit, Delete Recipes
// (The system must allow the client to add/view/edit/delete recipes)
// ============================================================================

const RecipeManager = {
    // Create ingredient input row
    createIngredientRow(name = '', qty = '') {
        const row = document.createElement('div');
        row.className = 'ingredient-row';
        row.innerHTML = `<input type="text" class="ing-name" placeholder="ingredient name" value="${Utils.escape(name)}" /> <input type="text" class="ing-qty" placeholder="quantity (e.g., 2 cups)" value="${Utils.escape(qty)}" /> <button type="button" class="remove-ing">×</button>`;

        row.querySelector('.remove-ing').addEventListener('click', () => {
            // Ensure at least one row remains
            if (DOM.ingredientsContainer.querySelectorAll('.ingredient-row').length > 1) {
                row.remove();
            }
        });
        return row;
    },

    // Initialize add form with one ingredient row
    initAddForm() {
        DOM.ingredientsContainer.innerHTML = '';
        DOM.ingredientsContainer.appendChild(this.createIngredientRow());
    },

    // Add Recipe
    async addRecipe(formData) {
        Utils.showLoading(true);
        try {
            const recipe = {
                id: Date.now(),
                name: formData.name,
                type: formData.type,
                time: formData.time,
                instr: formData.instr,
                ingredients: formData.ingredients.filter(i => i.name.trim())
            };

            state.recipes.unshift(recipe);
            await DB.saveRecipes(state.recipes);
            return recipe;
        } finally {
            Utils.showLoading(false);
        }
    },

    // Render home page (View Recipes)
    async renderHome() {
        Utils.showLoading(true);
        try {
            state.recipes = await DB.getRecipes();

            if (state.recipes.length === 0) {
                DOM.emptyState.classList.remove('hidden');
                DOM.recipesGrid.classList.add('hidden');
                return;
            }

            DOM.emptyState.classList.add('hidden');
            DOM.recipesGrid.classList.remove('hidden');
            DOM.recipesGrid.innerHTML = '';

            state.recipes.forEach(recipe => {
                const card = document.createElement('div');
                card.className = 'recipe-card';

                const ingList = recipe.ingredients.length > 0
                    ? recipe.ingredients.slice(0, 5).map(i =>
                        `<li>${Utils.escape(i.name)}${i.qty ? ' — ' + Utils.escape(i.qty) : ''}</li>`
                    ).join('')
                    : '<li>No ingredients</li>';

                card.innerHTML = `
                <div class="recipe-card-content">
                    <h3>${Utils.escape(recipe.name)}</h3>
                    <p><strong>Type:</strong> ${Utils.escape(recipe.type || '—')}</p>
                    <p><strong>Time:</strong> ${Utils.escape(recipe.time || '—')} ${recipe.time ? 'min' : ''}</p>
                    <p><strong>Ingredients:</strong></p>
                    <ul>${ingList}</ul>
                    ${recipe.ingredients.length > 5 ? '<p class="more-items">+ ' + (recipe.ingredients.length - 5) + ' more...</p>' : ''}
                </div>
                <button class="delete-icon" title="Delete">
                    <svg viewBox="0 0 24 24" class="trash-svg">
                        <path d="M3 6h18M9 6V4h6v2m-7 4v8m4-8v8m4-8v8"
                              stroke="currentColor" stroke-width="2"
                              fill="none" stroke-linecap="round"/>
                    </svg>
                </button>
            `;

                card.querySelector('.delete-icon').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteRecipe(recipe.id);
                });

                card.addEventListener('click', () => this.viewRecipe(recipe.id));
                DOM.recipesGrid.appendChild(card);
            });
        } finally {
            Utils.showLoading(false);
        }
    },

    // View single recipe
    viewRecipe(id) {
        const recipe = state.recipes.find(r => r.id === id);
        if (!recipe) {
            alert('Recipe not found');
            return;
        }

        state.currentRecipeId = id;
        state.currentRecipeBackup = JSON.parse(JSON.stringify(recipe));

        DOM.rv_title.textContent = recipe.name;
        this.renderRecipeView(recipe, false);
        ViewManager.show('recipe');
    },

    // Render recipe view (read or edit mode)
    renderRecipeView(recipe, editMode) {
        DOM.rv_content.innerHTML = '';

        if (!editMode) {
            // Read mode
            const ingList = recipe.ingredients.length > 0
                ? recipe.ingredients.map(i =>
                    `<li>${Utils.escape(i.name)}${i.qty ? ' — ' + Utils.escape(i.qty) : ''}</li>`
                ).join('')
                : '<li>No ingredients</li>';

            DOM.rv_content.innerHTML = `
                <div class="recipe-detail">
                    <p><strong>Recipe Name:</strong> ${Utils.escape(recipe.name)}</p>
                    <p><strong>Food Type:</strong> ${Utils.escape(recipe.type || 'Not specified')}</p>
                    <p><strong>Preparation Time:</strong> ${Utils.escape(recipe.time || 'Not specified')} ${recipe.time ? 'minutes' : ''}</p>

                    <p><strong>Ingredients:</strong></p>
                    <ul>${ingList}</ul>

                    <p><strong>Instructions:</strong></p>
                    <p class="instructions">${Utils.escape(recipe.instr || 'No instructions provided')}</p>
                </div>
            `;

            DOM.rv_editBtn.classList.remove('hidden');
            DOM.rv_saveBtn.classList.add('hidden');
            DOM.rv_cancelBtn.classList.add('hidden');
            DOM.rv_addListBtn.classList.remove('hidden');
            DOM.rv_deleteBtn.classList.remove('hidden');
        } else {
            // Edit mode
            const form = document.createElement('div');
            form.innerHTML = `
                <label>Recipe Name</label>
                <input id="edit_name" class="text-input" type="text" value="${Utils.escape(recipe.name)}" required />

                <label>Food Type</label>
                <input id="edit_type" class="text-input" type="text" value="${Utils.escape(recipe.type || '')}" />

                <label>Preparation Time (minutes)</label>
                <input id="edit_time" class="text-input" type="number" min="0" value="${Utils.escape(recipe.time || '')}" />

                <label>Instructions</label>
                <textarea id="edit_instr" class="expanding">${Utils.escape(recipe.instr || '')}</textarea>

                <label>Ingredients</label>
                <div id="editIngredients"></div>
                <div style="margin-top:10px">
                    <button type="button" id="edit_addIngBtn" class="secondary">+ add ingredient</button>
                </div>
            `;

            DOM.rv_content.appendChild(form);

            const editIngs = document.getElementById('editIngredients');
            recipe.ingredients.forEach(i => {
                editIngs.appendChild(this.createIngredientRow(i.name, i.qty));
            });

            if (recipe.ingredients.length === 0) {
                editIngs.appendChild(this.createIngredientRow());
            }

            document.getElementById('edit_addIngBtn').addEventListener('click', () => {
                editIngs.appendChild(this.createIngredientRow());
            });

            DOM.rv_editBtn.classList.add('hidden');
            DOM.rv_saveBtn.classList.remove('hidden');
            DOM.rv_cancelBtn.classList.remove('hidden');
            DOM.rv_addListBtn.classList.add('hidden');
            DOM.rv_deleteBtn.classList.add('hidden');
        }
    },

    // Save edited recipe (Edit Recipe)
    async saveRecipe() {
        const recipe = state.recipes.find(r => r.id === state.currentRecipeId);
        if (!recipe) return;

        const name = document.getElementById('edit_name').value.trim();
        if (!name) {
            alert('Recipe name is required');
            return;
        }

        Utils.showLoading(true);
        try {
            recipe.name = name;
            recipe.type = document.getElementById('edit_type').value.trim();
            recipe.time = document.getElementById('edit_time').value.trim();
            recipe.instr = document.getElementById('edit_instr').value.trim();
            const ingRows = document.querySelectorAll('#editIngredients .ingredient-row');
            recipe.ingredients = Array.from(ingRows).map(row => ({
                name: row.querySelector('.ing-name').value.trim(),
                qty: row.querySelector('.ing-qty').value.trim()
            })).filter(i => i.name);

            await DB.saveRecipes(state.recipes);
            DOM.rv_title.textContent = recipe.name;
            this.renderRecipeView(recipe, false);
            await this.renderHome();
            alert('Recipe saved successfully!');
        } finally {
            Utils.showLoading(false);
        }
    },

    // Cancel edit
    cancelEdit() {
        if (state.currentRecipeBackup) {
            const idx = state.recipes.findIndex(r => r.id === state.currentRecipeId);
            if (idx !== -1) {
                this.renderRecipeView(state.recipes[idx], false);
            }
        }
    },

    // Delete recipe
    async deleteRecipe(id) {
        const recipe = state.recipes.find(r => r.id === id);
        if (!recipe) return;

        if (confirm(`Delete "${recipe.name}"?`)) {
            Utils.showLoading(true);
            try {
                state.recipes = state.recipes.filter(r => r.id !== id);
                await DB.saveRecipes(state.recipes);
                await this.renderHome();
                ViewManager.show('home');
            } finally {
                Utils.showLoading(false);
            }
        }
    }
};

// ----------------------------------------------------------------------------

// ============================================================================
// SUCCESS CRITERION 3: Generate Seven-Day Meal Plan (Non-Duplicated)
// ============================================================================

const MealPlanner = {
    async generatePlan() {
        Utils.showLoading(true);
        try {
            state.recipes = await DB.getRecipes();

            if (state.recipes.length < 21) {
                alert(`You need at least 21 recipes to generate a 7-day plan (3 meals per day).\nCurrent recipes: ${state.recipes.length}`);
                return;
            }

            // Shuffle and select 21 unique recipes
            const shuffled = Utils.shuffle(state.recipes);
            const selected = shuffled.slice(0, 21);

            const sessionId = Utils.getSessionId();
            await DB.savePlan(sessionId, selected);

            // Render plan
            this.renderPlan(selected);
            DOM.planCreateListBtn.classList.remove('hidden');
        } finally {
            Utils.showLoading(false);
        }
    },

    renderPlan(recipes) {
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const meals = ['Breakfast', 'Lunch', 'Dinner'];

        DOM.weekGrid.innerHTML = '';

        days.forEach((day, dayIdx) => {
            const dayCard = document.createElement('div');
            dayCard.className = 'day-card';
            dayCard.innerHTML = `<h4 class="day-header">${day}</h4>`;

            const mealsContainer = document.createElement('div');
            mealsContainer.className = 'meals-container';

            meals.forEach((meal, mealIdx) => {
                const recipeIdx = dayIdx * 3 + mealIdx;
                const recipe = recipes[recipeIdx];

                const mealSlot = document.createElement('div');
                mealSlot.className = 'meal-slot';
                mealSlot.innerHTML = `
                    <div class="meal-type">${meal}</div>
                    <div class="meal-recipe">
                        <strong>${Utils.escape(recipe.name)}</strong>
                        ${recipe.type ? `<div class="meal-meta">${Utils.escape(recipe.type)}</div>` : ''}
                    </div>
                `;

                mealSlot.querySelector('.meal-recipe').addEventListener('click', () => {
                    RecipeManager.viewRecipe(recipe.id);
                });

                mealsContainer.appendChild(mealSlot);
            });

            dayCard.appendChild(mealsContainer);
            DOM.weekGrid.appendChild(dayCard);
        });
    },
    
    // Part of Shopping List functionality, but logically tied to Meal Plan creation
    async createShoppingListFromPlan() {
        Utils.showLoading(true);
        try {
            const sessionId = Utils.getSessionId();
            const recipes = await DB.getPlan(sessionId);

            if (!recipes) {
                alert('Please generate a meal plan first');
                return;
            }

            const consolidated = {};

            // Consolidate all ingredients
            recipes.forEach(recipe => {
                recipe.ingredients.forEach(ing => {
                    const key = ing.name.toLowerCase().trim();
                    if (!key) return;

                    if (!consolidated[key]) {
                        consolidated[key] = { name: ing.name, qty: ing.qty || '' };
                    } else {
                        if (ing.qty) {
                            consolidated[key].qty = Utils.consolidateQuantities(
                                consolidated[key].qty,
                                ing.qty
                            );
                        }
                    }
                });
            });

            const items = Object.values(consolidated);
            const listName = `Meal Plan ${Utils.formatDate()}`;
            const newList = {
                id: Date.now(),
                name: listName,
                items: items
            };

            state.lists.unshift(newList);
            await DB.saveLists(state.lists);

            alert(`Shopping list "${listName}" created with ${items.length} items!`);
            await ListManager.renderLists();
            ViewManager.show('lists');
        } finally {
            Utils.showLoading(false);
        }
    }
};

// ----------------------------------------------------------------------------

// ============================================================================
// SUCCESS CRITERION 4, 5, 6, 7: Shopping Lists
// (Create, Add from Recipe, Consolidate, View, Delete)
// ============================================================================

const ListManager = {
    // Create new list (Criterion 4)
    async createList() {
        const name = prompt('Enter shopping list name:');
        if (name === null) return;

        Utils.showLoading(true);
        try {
            const listName = name.trim() || `List ${Utils.formatDate()}`;
            const newList = {
                id: Date.now(),
                name: listName,
                items: []
            };

            state.lists.unshift(newList);
            await DB.saveLists(state.lists);
            await this.renderLists();
        } finally {
            Utils.showLoading(false);
        }
    },

    // Render all lists (Criterion 7: View Shopping Lists)
    async renderLists() {
        Utils.showLoading(true);
        try {
            state.lists = await DB.getLists();
            DOM.listsGrid.innerHTML = '';

            if (state.lists.length === 0) {
                DOM.listsGrid.innerHTML = '<div class="empty-state">No shopping lists yet. Create one to get started!</div>';
                return;
            }

            state.lists.forEach(list => {
                const card = document.createElement('div');
                card.className = 'recipe-card list-card';

                card.innerHTML = `
                <div class="recipe-card-content">
                    <h3>${Utils.escape(list.name)}</h3>
                    <p>${list.items.length} item${list.items.length !== 1 ? 's' : ''}</p>
                </div>
                <div class="list-actions">
                    <button class="view-list secondary">Open</button>
                    <button class="delete-list danger-btn">Delete</button>
                </div>
            `;

                card.querySelector('.view-list').addEventListener('click', () => {
                    this.viewList(list.id);
                });

                card.querySelector('.delete-list').addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.deleteList(list.id);
                });

                DOM.listsGrid.appendChild(card);
            });
        } finally {
            Utils.showLoading(false);
        }
    },

    // View list detail (Criterion 7: View Shopping Lists)
    viewList(id) {
        const list = state.lists.find(l => l.id === id);
        if (!list) {
            alert('List not found');
            return;
        }

        state.currentListId = id;
        DOM.listFileTitle.textContent = list.name;
        DOM.listFileContent.innerHTML = '';

        if (list.items.length === 0) {
            DOM.listFileContent.innerHTML = '<div class="empty-state">This list is empty</div>';
        } else {
            const ul = document.createElement('ul');
            ul.className = 'shopping-list';

            list.items.forEach(item => {
                const li = document.createElement('li');
                li.innerHTML = `
                    <span class="item-name">${Utils.escape(item.name)}</span>
                    ${item.qty ? `<span class="item-qty">${Utils.escape(item.qty)}</span>` : ''}
                `;
                ul.appendChild(li);
            });

            DOM.listFileContent.appendChild(ul);
        }

        ViewManager.show('listfile');
    },

    // Delete list (Criterion 7: Delete Shopping Lists)
    async deleteList(id) {
        const list = state.lists.find(l => l.id === id);
        if (!list) return;

        if (confirm(`Delete shopping list "${list.name}"?`)) {
            Utils.showLoading(true);
            try {
                state.lists = state.lists.filter(l => l.id !== id);
                await DB.saveLists(state.lists);
                await this.renderLists();
            } finally {
                Utils.showLoading(false);
            }
        }
    },

    // Add recipe ingredients to list (Criterion 5 & 6)
    async addRecipeToList(recipeId, listId) {
        const recipe = state.recipes.find(r => r.id === recipeId);
        const list = state.lists.find(l => l.id === listId);

        if (!recipe || !list) {
            alert('Recipe or list not found');
            return;
        }

        Utils.showLoading(true);
        try {
            let added = 0;
            let consolidated = 0;

            recipe.ingredients.forEach(ing => {
                const key = ing.name.toLowerCase().trim();
                if (!key) return;

                const existing = list.items.find(item =>
                    item.name.toLowerCase().trim() === key
                );

                if (existing) {
                    // Consolidate (Criterion 6)
                    if (ing.qty) {
                        existing.qty = Utils.consolidateQuantities(existing.qty, ing.qty);
                        consolidated++;
                    }
                } else {
                    // Add new (Criterion 5)
                    list.items.push({
                        name: ing.name,
                        qty: ing.qty || ''
                    });
                    added++;
                }
            });

            await DB.saveLists(state.lists);

            let message = `Added to "${list.name}": `;
            if (added > 0 && consolidated > 0) {
                message += `${added} new item${added > 1 ? 's' : ''}, ${consolidated} consolidated`;
            } else if (added > 0) {
                message += `${added} new item${added > 1 ? 's' : ''}`;
            } else if (consolidated > 0) {
                message += `${consolidated} item${consolidated > 1 ? 's' : ''} consolidated`;
            } else {
                message = 'No changes made';
            }

            alert(message);
        } finally {
            Utils.showLoading(false);
        }
    },

    // Show list chooser modal
    async showChooser() {
        Utils.showLoading(true);
        try {
            state.lists = await DB.getLists();
            DOM.chooserExisting.innerHTML = '';

            if (state.lists.length > 0) {
                state.lists.forEach(list => {
                    const btn = document.createElement('button');
                    btn.className = 'list-choice-btn';
                    btn.textContent = list.name;
                    btn.addEventListener('click', () => {
                        this.addRecipeToList(state.currentRecipeId, list.id);
                        this.hideChooser();
                    });
                    DOM.chooserExisting.appendChild(btn);
                });
            } else {
                DOM.chooserExisting.innerHTML = '<p class="no-lists">No existing lists. Create a new one below.</p>';
            }

            DOM.newListName.value = '';
            DOM.listChooser.classList.remove('hidden');
        } finally {
            Utils.showLoading(false);
        }
    },

    hideChooser() {
        DOM.listChooser.classList.add('hidden');
    },

    // Create list and add recipe
    async createAndAddToList() {
        Utils.showLoading(true);
        try {
            const name = DOM.newListName.value.trim() || `List ${Utils.formatDate()}`;

            const newList = {
                id: Date.now(),
                name: name,
                items: []
            };

            state.lists.unshift(newList);
            await DB.saveLists(state.lists);
            await this.addRecipeToList(state.currentRecipeId, newList.id);
            this.hideChooser();
            await this.renderLists();
        } finally {
            Utils.showLoading(false);
        }
    }
};

// ----------------------------------------------------------------------------

// ============================================================================
// EVENT LISTENERS
// ============================================================================

function setupEventListeners() {
    // Login
    DOM.loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = DOM.username.value.trim();
        const password = DOM.password.value;

        if (Auth.login(username, password)) {
            DOM.loginError.textContent = '';
            DOM.username.value = '';
            DOM.password.value = '';
        } else {
            DOM.loginError.textContent = 'Incorrect username or password';
        }
    });
    DOM.logoutBtn.addEventListener('click', Auth.logout);

    // Navigation
    DOM.navButtons.forEach(btn => {
        btn.addEventListener('click', async () => {
            const view = btn.dataset.view;
            if (view === 'home') {
                await RecipeManager.renderHome();
            } else if (view === 'add') {
                RecipeManager.initAddForm();
            } else if (view === 'lists') {
                await ListManager.renderLists();
            } else if (view === 'plan') {
                const sessionId = Utils.getSessionId();
                Utils.showLoading(true);
                try {
                    const planData = await DB.getPlan(sessionId);
                    if (planData) {
                        MealPlanner.renderPlan(planData);
                        DOM.planCreateListBtn.classList.remove('hidden');
                    } else {
                        DOM.weekGrid.innerHTML = '<div class="empty-state">Click "Generate 7-day plan" to create your meal plan</div>';
                        DOM.planCreateListBtn.classList.add('hidden');
                    }
                } finally {
                    Utils.showLoading(false);
                }
            }
            ViewManager.show(view);
        });
    });

    // Back buttons
    document.querySelectorAll('.back').forEach(btn => {
        btn.addEventListener('click', async () => {
            const target = btn.dataset.view;
            if (target === 'home') {
                await RecipeManager.renderHome();
            } else if (target === 'lists') {
                await ListManager.renderLists();
            }
            ViewManager.show(target);
        });
    });

    // Add Recipe Form
    DOM.addIngBtn.addEventListener('click', () => {
        DOM.ingredientsContainer.appendChild(RecipeManager.createIngredientRow());
    });
    DOM.addRecipeForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('r_name').value.trim();
        if (!name) {
            alert('Please enter a recipe name');
            return;
        }
        const ingRows = DOM.ingredientsContainer.querySelectorAll('.ingredient-row');
        const ingredients = Array.from(ingRows).map(row => ({
            name: row.querySelector('.ing-name').value.trim(),
            qty: row.querySelector('.ing-qty').value.trim()
        }));
        const formData = {
            name: name,
            type: document.getElementById('r_type').value.trim(),
            time: document.getElementById('r_time').value.trim(),
            instr: document.getElementById('r_instructions').value.trim(),
            ingredients: ingredients
        };

        await RecipeManager.addRecipe(formData);
        DOM.addRecipeForm.reset();
        RecipeManager.initAddForm();
        await RecipeManager.renderHome();
        ViewManager.show('home');
        alert('Recipe added successfully!');
    });

    // Recipe View Actions
    DOM.rv_editBtn.addEventListener('click', () => {
        const recipe = state.recipes.find(r => r.id === state.currentRecipeId);
        if (recipe) {
            RecipeManager.renderRecipeView(recipe, true);
        }
    });
    DOM.rv_saveBtn.addEventListener('click', async () => {
        await RecipeManager.saveRecipe();
    });
    DOM.rv_cancelBtn.addEventListener('click', () => {
        RecipeManager.cancelEdit();
    });
    DOM.rv_deleteBtn.addEventListener('click', async () => {
        if (state.currentRecipeId) {
            await RecipeManager.deleteRecipe(state.currentRecipeId);
        }
    });
    DOM.rv_addListBtn.addEventListener('click', async () => {
        await ListManager.showChooser();
    });

    // Lists
    DOM.createListBtn.addEventListener('click', async () => {
        await ListManager.createList();
    });

    // List Chooser Modal
    DOM.createAndAddBtn.addEventListener('click', async () => {
        await ListManager.createAndAddToList();
    });
    DOM.cancelChooser.addEventListener('click', () => {
        ListManager.hideChooser();
    });

    // Meal Planner
    DOM.generatePlanBtn.addEventListener('click', async () => {
        await MealPlanner.generatePlan();
    });
    DOM.planCreateListBtn.addEventListener('click', async () => {
        await MealPlanner.createShoppingListFromPlan();
    });
}

// ----------------------------------------------------------------------------

// ============================================================================
// INITIALIZATION
// ============================================================================

async function init() {
    // Check if API URL is configured
    if (API_URL === 'YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE') {
        alert('⚠️ SETUP REQUIRED\n\nPlease configure your Google Apps Script API URL in app.js\n\nFind the line:\nconst API_URL = "YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE";\n\nAnd replace it with your deployed Web App URL.');
    }

    // Setup event listeners
    setupEventListeners();
    // Initialize first ingredient row
    RecipeManager.initAddForm();
    // Check authentication
    Auth.checkAuth();
}

// Start application
document.addEventListener('DOMContentLoaded', init);
