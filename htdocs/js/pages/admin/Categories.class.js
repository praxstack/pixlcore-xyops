// Admin Page -- Category Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Categories = class Categories extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'ec';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_categories', 'edit_categories', 'delete_categories')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show category list
		app.setWindowTitle('event_categories');
		app.setHeaderTitle('event_categories');
		
		// this.loading();
		// app.api.post( 'app/get_categories', copy_object(args), this.receive_categories.bind(this) );
		
		// kill drag operation if in progress (i.e. from onDataUpdate)
		this.cancelGridDrag( this.div.find('div.data_grid') );
		
		// use categories in app cache
		this.receive_categories({
			code: 0,
			rows: app.categories,
			list: { length: app.categories.length }
		});
	}
	
	receive_categories(resp) {
		// receive all categories from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.categories = resp.rows;
		
		var drag_handle = app.isCategoryLimited() ? '<div class="td_drag_handle" style="cursor:default"><i class="mdi mdi-drag-horizontal"></i></div>' :
			`<div class="td_drag_handle" draggable="true" title="${encode_attrib_entities(config.ui.tooltips.drag_to_reorder)}"><i class="mdi mdi-drag-horizontal"></i></div>`;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.event_categories;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .category_grid in responsive.css.
		var grid_opts = {
			id: 't_cl_categories',
			rows: this.categories,
			class: 'data_grid category_grid',
			grid_template_columns: 'min-content auto auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var classes = [], actions = [];
			if (app.hasPrivilege('edit_categories')) actions.push( `<button class="link" onClick="$P().edit_category(${idx})"><b>${config.ui.links.edit}</b></button>` );
			if (app.hasPrivilege('delete_categories')) actions.push( `<button class="link danger" onClick="$P().delete_category(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var cat_events = find_objects( app.events, { category: item.id } );
			var num_events = cat_events.length;
			
			var tds = [
				drag_handle,
				'<b>' + self.getNiceCategory(item, app.hasPrivilege('edit_categories')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				'<a href="#Events?category=' + item.id + '">' + commify( num_events ) + '</a>',
				// commify( item.max_jobs ),
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				actions.join(' | ')
			];
			// if (app.isCategoryLimited()) tds.shift();
			
			if (!item.enabled) classes.push('disabled');
			if (item.color) classes.push( 'clr_' + item.color );
			if (classes.length) tds.className = classes.join(' ');
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_categories', 'edit_categories')) html += `<div class="button mobile_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button mobile_collapse" onClick="$P().do_sort()"><i class="mdi mdi-sort">&nbsp;</i><span>${config.ui.buttons.sort_items}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			if (app.hasPrivilege('create_categories')) html += `<div class="button default" id="btn_new" onClick="$P().do_new_from_list()"><i class="mdi mdi-folder-plus-outline">&nbsp;</i><span>${config.ui.buttons.new_category}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
		
		if (!app.isCategoryLimited()) this.setupDraggableGrid({
			table_sel: this.div.find('div.data_grid'), 
			handle_sel: 'div.td_drag_handle', 
			drag_ghost_sel: 'div:nth-child(2)', 
			drag_ghost_x: 5, 
			drag_ghost_y: 10, 
			callback: this.category_move.bind(this)
		});
	}
	
	category_move($rows) {
		// a drag operation has been completed
		var items = [];
		
		$rows.each( function(idx) {
			var $row = $(this);
			items.push({
				id: $row.attr('data-id'), // keep numeric-looking IDs as strings
				sort_order: idx
			});
		});
		
		var data = {
			items: items
		};
		app.api.post( 'app/multi_update_category', data, function(resp) {
			// done
		} );
	}
	
	do_sort() {
		// pop dialog to allow the user to select a single-time sort
		var self = this;
		var btn = ['sort', config.ui.buttons.apply_sort];
		var html = '';
		
		html += `<div class="dialog_intro">${config.ui.intros.sort_categories}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// sort options
		html += this.getFormRow({
			id: 'd_cl_sort',
			content: this.getFormMenuSingle({
				id: 'fe_cl_sort',
				value: ''
			})
		});
		
		html += '</div>';
		
		Dialog.confirm( 'sort_categories', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var sort_method = $('#fe_cl_sort').val();
			var cats = deep_copy_object( self.categories );
			
			// decorate cats with event count (local copy)
			cats.forEach( function(cat) {
				var cat_events = find_objects( app.events, { category: cat.id } );
				cat.num_events = cat_events.length;
			} );
			
			// perform sort on temp copy
			switch (sort_method) {
				case 'title_asc':
					cats.sort( function(a, b) {
						return a.title.toLowerCase().localeCompare( b.title.toLowerCase() );
					} );
				break;
				
				case 'title_desc':
					cats.sort( function(a, b) {
						return b.title.toLowerCase().localeCompare( a.title.toLowerCase() );
					} );
				break;
				
				case 'author_asc':
					cats.sort( function(a, b) {
						return a.username.toLowerCase().localeCompare( b.username.toLowerCase() );
					} );
				break;
				
				case 'author_desc':
					cats.sort( function(a, b) {
						return b.username.toLowerCase().localeCompare( a.username.toLowerCase() );
					} );
				break;
				
				case 'events_desc':
					sort_by( cats, 'num_events', { type: 'number', dir: -1 } );
				break;
				
				case 'events_asc':
					sort_by( cats, 'num_events', { type: 'number', dir: 1 } );
				break;
				
				case 'date_desc':
					sort_by( cats, 'created', { type: 'number', dir: -1 } );
				break;
				
				case 'date_asc':
					sort_by( cats, 'created', { type: 'number', dir: 1 } );
				break;
			} // switch
			
			// compose request for multi_update_category api
			var req = {
				items: cats.map( function(cat, idx) {
					return { id: cat.id, sort_order: idx };
				} )
			};
			
			Dialog.showProgress( 1.0, 'sort_categories' );
			
			app.api.post( 'app/multi_update_category', req, function(resp) {
				Dialog.hideProgress();
				if (!self.active) return; // sanity
				
				app.showMessage('success', 'categories_sorted');
			} ); // api.post
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_cl_sort') );
		Dialog.autoResize();
	}
	
	do_new_from_list() {
		// start new category
		this.edit_category(-1);
	}
	
	edit_category(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Categories?sub=edit&id=' + this.categories[idx].id );
		else Nav.go( '#Categories?sub=new' );
	}
	
	delete_category(idx) {
		// delete category from search results
		this.category = this.categories[idx];
		this.show_delete_category_dialog();
	}
	
	go_history() {
		Nav.go( '#Categories?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([ 'category_list', 'category_revision_history' ]);
		app.setWindowTitle( config.ui.titles.category_revision_history );
		
		this.goRevisionHistory({
			activityType: 'categories',
			itemKey: 'category',
			editPageID: 'Categories',
			itemMenu: {
				label: '<i class="icon mdi mdi-folder-open-outline">&nbsp;</i>' + config.ui.labels.category_filter,
				options: [['', config.ui.menu_bits.any_category]].concat( app.categories ),
				default_icon: 'folder-open-outline'
			}
		});
	}
	
	gosub_new(args) {
		// create new category
		var html = '';
		app.setWindowTitle('new_category');
		
		app.setHeaderNav([ 'category_list', 'new_category' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_event_category;
			html += `<div class="box_subtitle"><a href="#Categories?sub=list">${config.ui.links.back_to_category_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.category = {
			id: "",
			title: "",
			notes: "",
			// max_jobs: 0,
			enabled: true,
			color: 'plain',
			limits: [],
			actions: []
		};
		this.limits = this.category.limits; // for res limit editor
		this.actions = this.category.actions; // for job action editor
		
		html += this.get_category_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().cancel_category_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save" id="btn_save" onClick="$P().do_new_category()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_category}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ec_color, #fe_ec_icon') );
		// MultiSelect.init( this.div.find('select[multiple]') );
		$('#fe_ec_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_category_edit() {
		// cancel editing category and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#Categories?sub=list' );
	}
	
	do_new_category(force) {
		// create new category
		app.clearError();
		var category = this.get_category_form_json();
		if (!category) return; // error
		
		this.category = category;
		
		Dialog.showProgress( 1.0, 'create_category' );
		app.api.post( 'app/create_category', category, this.new_category_finish.bind(this) );
	}
	
	new_category_finish(resp) {
		// new category created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Categories?sub=list');
		app.showMessage('success', 'category_created');
	}
	
	gosub_edit(args) {
		// edit category subpage
		this.loading();
		app.api.post( 'app/get_category', { id: args.id }, this.receive_category.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_category(resp) {
		// edit existing category
		var html = '';
		if (!this.active) return; // sanity
		
		if (this.args.rollback && this.rollbackData) {
			resp.category = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.category.revision }) );
		}
		
		this.category = resp.category;
		this.limits = this.category.limits; // for res limit editor
		this.actions = this.category.actions; // for job action editor
		
		app.setWindowTitle( substitute(config.ui.titles.edit_category, { title: this.category.title }) );
		
		app.setHeaderNav([
			'category_list',
			{ icon: this.category.icon || 'folder-open-outline', title: encode_entities(this.category.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += `<div class="button icon right secondary sm_hide" title="${encode_attrib_entities(config.ui.tooltips.job_history)}" onClick="$P().go_job_history()"><i class="mdi mdi-cloud-search-outline"></i></div>`;
			html += config.ui.titles.edit_category_details;
			html += `<div class="box_subtitle"><a href="#Categories?sub=list">${config.ui.links.back_to_category_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_category_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_category_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_category_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_category()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ec_color, #fe_ec_icon') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('category');
	}
	
	go_job_history() {
		// jump over to job history for cat
		Nav.go( 'Search?category=' + this.category.id );
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var category = this.get_category_form_json();
		if (!category) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.category.name,
			dataType: 'category',
			api: this.args.id ? 'update_category' : 'create_category',
			data: category
		});
	}
	
	go_edit_history() {
		Nav.go( '#Categories?sub=history&id=' + this.category.id );
	}
	
	do_save_category() {
		// save changes to category
		app.clearError();
		var category = this.get_category_form_json();
		if (!category) return; // error
		
		this.category = category;
		
		Dialog.showProgress( 1.0, 'save_category' );
		app.api.post( 'app/update_category', category, this.save_category_finish.bind(this) );
	}
	
	save_category_finish(resp) {
		// new category saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Categories?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'category_saved');
	}
	
	show_delete_category_dialog() {
		// show dialog confirming category delete action
		var self = this;
		
		// check for events first
		var cat_events = find_objects( app.events, { category: this.category.id } );
		var num_events = cat_events.length;
		if (num_events) return app.doError('category_delete_has_events');
		
		// check inside workflows too
		find_objects( app.events, { type: 'workflow' } ).forEach( function(event) {
			if (!event.workflow || !event.workflow.nodes) return; // sanity
			event.workflow.nodes.forEach( function(node) {
				if ((node.type == 'job') && node.data && (node.data.category == self.category.id)) num_events++;
			} );
		} );
		if (num_events) return app.doError('category_delete_has_workflow_jobs');
		
		var message = substitute(config.ui.messages.category_delete_confirm, { title: encode_entities(this.category.title) });
		Dialog.confirmDanger( 'delete_category', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_category' );
				app.api.post( 'app/delete_category', self.category, self.delete_category_finish.bind(self) );
			}
		} );
	}
	
	delete_category_finish(resp) {
		// finished deleting category
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Categories?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.category_deleted, { title: encode_entities(this.category.title) }) );
	}
	
	get_category_edit_html() {
		// get html for editing an category (or creating a new one)
		var html = '';
		var category = this.category;
		
		if (category.id) {
			// category id
			html += this.getFormRow({
				id: 'd_ec_id',
				content: this.getFormText({
					id: 'fe_ec_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: category.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_ec_title',
			content: this.getFormText({
				id: 'fe_ec_title',
				spellcheck: 'false',
				value: category.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_ec_enabled',
			content: this.getFormCheckbox({
				id: 'fe_ec_enabled',
				checked: category.enabled
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_ec_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ec_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: category.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// color
		html += this.getFormRow({
			id: 'd_ec_color',
			content: this.getFormMenuSingle({
				id: 'fe_ec_color',
				options: config.ui.menus.category_colors,
				value: category.color
			})
		});
		
		// actions
		// (requires this.actions to be populated)
		html += this.getFormRow({
			id: 'd_ec_job_actions',
			content: '<div id="d_ec_jobact_table">' + this.getJobActionTable() + '</div>'
		});
		
		// default resource limits
		// (requires this.limits to be populated)
		html += this.getFormRow({
			id: 'd_ec_resource_limits',
			content: '<div id="d_ec_reslim_table">' + this.getResLimitTable() + '</div>'
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_ec_notes',
			content: this.getFormTextarea({
				id: 'fe_ec_notes',
				rows: 5,
				value: category.notes
			})
		});
		
		return html;
	}
	
	get_category_form_json() {
		// get api key elements from form, used for new or edit
		var category = this.category;
		
		category.title = $('#fe_ec_title').val().trim();
		category.enabled = !!$('#fe_ec_enabled').is(':checked');
		category.icon = $('#fe_ec_icon').val();
		category.color = $('#fe_ec_color').val();
		// category.max_jobs = parseInt( $('#fe_ec_max_jobs').val() );
		// category.hostname_match = $('#fe_ec_match').val();
		category.notes = $('#fe_ec_notes').val();
		
		if (!category.title.length) {
			return app.badField('#fe_ec_title');
		}
		
		return category;
	}
	
	onDataUpdate(key, data) {
		// refresh list if categories were updated
		if ((key == 'categories') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
