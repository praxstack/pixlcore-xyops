// Admin Page -- User Roles

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Roles = class Roles extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'ur';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('admin')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		// app.setHeaderTitle( '<i class="mdi mdi-key-chain">&nbsp;</i>User Role Management' );
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show User Role list
		app.setWindowTitle('role_list');
		app.setHeaderTitle('role_list');
		this.loading();
		app.api.post( 'app/get_roles', copy_object(args), this.receive_roles.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_roles(resp) {
		// receive all roles from server, render them sorted
		var self = this;
		var html = '';
		if (!resp.rows) resp.rows = [];
		
		if (!this.active) return; // sanity
		
		// sort by title ascending
		this.roles = resp.rows.sort( function(a, b) {
			return a.title.toLowerCase().localeCompare( b.title.toLowerCase() );
		} );
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.user_roles;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .role_grid in responsive.css.
		var grid_opts = {
			id: 't_rl_roles',
			rows: this.roles,
			class: 'data_grid role_grid',
			grid_template_columns: 'min-content auto auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [
				'<button class="link" onClick="$P().edit_role('+idx+')"><b>' + config.ui.links.edit + '</b></button>',
				'<button class="link danger" onClick="$P().delete_role('+idx+')"><b>' + config.ui.links.delete + '</b></button>'
			];
			
			var num_users = 0;
			app.users.forEach( function(user) { if (user.roles && user.roles.includes(item.id)) num_users++; } );
			
			var tds = [
				'<div class="td_drag_handle" style="cursor:default">' + self.getFormCheckbox({
					checked: item.enabled,
					onChange: '$P().toggle_role_enabled(this,' + idx + ')'
				}) + '</div>',
				'<b>' + self.getNiceRole(item, true) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				commify( num_users ),
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				actions.join(' | ')
			];
			
			if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			html += '<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>' + config.ui.buttons.import_file + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.revision_history + '</span></div>';
			html += '<div class="button default" id="btn_new" onClick="$P().edit_role(-1)"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>' + config.ui.buttons.new_role + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	toggle_role_enabled(elem, idx) {
		// toggle role checkbox, actually do the enable/disable here, update row
		var self = this;
		var item = this.roles[idx];
		
		if (config.alt_to_toggle && !app.lastClick.altKey) {
			$(elem).prop('checked', !$(elem).is(':checked'));
			return app.showMessage('warning', 'alt_to_toggle', 8);
		}
		
		item.enabled = !!$(elem).is(':checked');
		
		app.api.post( 'app/update_role', { id: item.id, enabled: item.enabled }, function(resp) {
			if (!self.active) return; // sanity
			
			if (item.enabled) $(elem).closest('ul').removeClass('disabled');
			else $(elem).closest('ul').addClass('disabled');
		} );
	}
	
	edit_role(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Roles?sub=edit&id=' + this.roles[idx].id );
		else Nav.go( '#Roles?sub=new' );
	}
	
	delete_role(idx) {
		// delete role
		this.role = this.roles[idx];
		this.show_delete_role_dialog();
	}
	
	go_history() {
		Nav.go( '#ActivityLog?action=roles' );
	}
	
	gosub_new(args) {
		// create new role
		var html = '';
		app.setWindowTitle( config.ui.titles.new_user_role );
		
		app.setHeaderNav([
			'role_list',
			'new_role'
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_user_role;
			html += `<div class="box_subtitle"><a href="#Roles?sub=list">${config.ui.links.back_to_role_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.role = { 
			id: '',
			title: '',
			enabled: true,
			icon: '',
			notes: '',
			categories: [],
			groups: [],
			privileges: {}
		};
		
		html += this.get_role_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button phone_collapse" onClick="$P().cancel_role_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			html += '<div class="button save" id="btn_save" onClick="$P().do_new_role()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.create_role + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ur_icon') );
		$('#fe_ur_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_role_edit() {
		// cancel editing role and return to list
		$('.button.save').removeClass('primary');
		Nav.go( 'Roles?sub=list' );
	}
	
	do_new_role() {
		// create new role
		app.clearError();
		var role = this.get_role_form_json();
		if (!role) return; // error
		
		this.role = role;
		
		Dialog.showProgress( 1.0, 'create_role' );
		app.api.post( 'app/create_role', role, this.new_role_finish.bind(this) );
	}
	
	new_role_finish(resp) {
		// new User Role created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go( 'Roles?sub=list' );
		
		app.showMessage('success', 'role_created');
	}
	
	gosub_edit(args) {
		// edit User Role subpage
		this.loading();
		app.api.post( 'app/get_role', { id: args.id }, this.receive_role.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_role(resp) {
		// edit existing User Role
		var html = '';
		this.role = resp.role;
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_user_role, { title: this.role.title }) );
		
		app.setHeaderNav([
			'role_list',
			{ icon: this.role.icon || 'account-group-outline', title: encode_entities(this.role.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += config.ui.titles.edit_role_details;
			html += `<div class="box_subtitle"><a href="#Roles?sub=list">${config.ui.links.back_to_role_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_role_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button cancel mobile_collapse" onClick="$P().cancel_role_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.close + '</span></div>';
			html += '<div class="button danger mobile_collapse" onClick="$P().show_delete_role_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>' + config.ui.buttons.delete + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			// html += '<div class="button secondary mobile_collapse" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>History...</span></div>';
			html += '<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_role()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.save_changes + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ur_icon') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('user role');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var role = this.get_role_form_json();
		if (!role) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.role.name,
			dataType: 'role',
			api: this.args.id ? 'update_role' : 'create_role',
			data: role
		});
	}
	
	go_edit_history() {
		Nav.go( '#ActivityLog?action=roles&query=' + this.role.id );
	}
	
	do_save_role() {
		// save changes to role
		app.clearError();
		var role = this.get_role_form_json();
		if (!role) return; // error
		
		this.role = role;
		
		Dialog.showProgress( 1.0, 'save_role' );
		app.api.post( 'app/update_role', role, this.save_role_finish.bind(this) );
	}
	
	save_role_finish(resp) {
		// new User Role saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Roles?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'role_saved');
	}
	
	show_delete_role_dialog() {
		// show dialog confirming role delete action
		var self = this;
		
		var message = substitute(config.ui.messages.role_delete_confirm, { title: encode_entities(this.role.title) });
		Dialog.confirmDanger( 'delete_role', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_role' );
				app.api.post( 'app/delete_role', self.role, self.delete_role_finish.bind(self) );
			}
		} );
	}
	
	delete_role_finish(resp) {
		// finished deleting User Role
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Roles?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.role_deleted, { title: encode_entities(this.role.title) }));
	}
	
	get_role_edit_html() {
		// get html for editing an User Role (or creating a new one)
		var html = '';
		var role = this.role;
		
		if (role.id) {
			// id
			html += this.getFormRow({
				id: 'd_ur_id',
				content: this.getFormText({
					id: 'fe_ur_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: role.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_ur_title',
			content: this.getFormText({
				id: 'fe_ur_title',
				value: role.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_ur_enabled',
			content: this.getFormCheckbox({
				id: 'fe_ur_enabled',
				checked: role.enabled
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_ur_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ur_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: role.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// privilege list
		html += this.getFormRow({
			id: 'd_ur_privs',
			content: this.getFormMenuMulti({
				id: 'fe_ak_privs',
				options: config.ui.privilege_list,
				values: hash_keys_to_array( role.privileges ),
				default_icon: 'card-bulleted-outline',
				onChange: '$P().onPrivChange(this)',
				'data-hold': 1,
				'data-volatile': 1,
				'data-admin_set': role.privileges.admin ? 1 : ''
			})
		});
		
		// category privileges
		html += this.getFormRow({
			id: 'd_ur_cats',
			content: this.getFormMenuMulti({
				id: 'fe_ur_cats',
				options: app.categories,
				values: role.categories || [],
				default_icon: 'folder-open-outline',
				'data-hold': 1
			})
		});
		
		// group privileges
		html += this.getFormRow({
			id: 'd_ur_groups',
			content: this.getFormMenuMulti({
				id: 'fe_ur_groups',
				options: app.groups,
				values: role.groups || [],
				default_icon: 'server-network',
				'data-hold': 1
			})
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_ur_notes',
			content: this.getFormTextarea({
				id: 'fe_ur_notes',
				rows: 5,
				value: role.notes
			})
		});
		
		return html;
	}
	
	onPrivChange(elem) {
		// privileges changed, resolve "admin is god" thing here
		var $elem = $(elem);
		var priv_list = $elem.val();
		var is_admin = find_in_array(priv_list, 'admin');
		
		if (is_admin && (priv_list.length > 1)) {
			if ($elem.data('admin_set')) {
				// user tried to add another priv with admin set, so deactivate admin
				var admin = find_object( elem.options, { value: 'admin' } );
				admin.selected = false;
				$elem.trigger('change');
				is_admin = false;
			}
			else {
				// user tried to add admin with other privs, so set admin to be solo
				$elem.val(['admin']).trigger('change');
				is_admin = true;
			}
		}
		
		$elem.data('admin_set', is_admin);
	}
	
	get_role_form_json() {
		// get role elements from form, used for new or edit
		var role = this.role;
		
		role.title = $('#fe_ur_title').val().trim();
		role.enabled = $('#fe_ur_enabled').is(':checked') ? true : false;
		role.icon = $('#fe_ur_icon').val();
		role.privileges = array_to_hash_keys( $('#fe_ak_privs').val(), 1 );
		role.categories = $('#fe_ur_cats').val();
		role.groups = $('#fe_ur_groups').val();
		role.notes = $('#fe_ur_notes').val();
		
		if (!role.title.length) {
			return app.badField('#fe_ur_title');
		}
		
		return role;
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		delete this.roles;
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
