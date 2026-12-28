// Admin Page -- API Keys

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.APIKeys = class APIKeys extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('admin')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		// app.setHeaderTitle( '<i class="mdi mdi-key-chain">&nbsp;</i>API Key Management' );
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show API Key list
		app.setWindowTitle('api_key_list');
		app.setHeaderTitle('api_key_list');
		this.loading();
		app.api.post( 'app/get_api_keys', copy_object(args), this.receive_keys.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_keys(resp) {
		// receive all API Keys from server, render them sorted
		// this.lastAPIKeysResp = resp;
		var html = '';
		if (!resp.rows) resp.rows = [];
		
		if (!this.active) return; // sanity
		
		// sort by title ascending
		this.api_keys = resp.rows.sort( function(a, b) {
			return a.title.toLowerCase().localeCompare( b.title.toLowerCase() );
		} );
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.api_keys;
		html += '</div>';
		html += '<div class="box_content table">';
		
		var self = this;
		// Column order must match the collapse rules for .key_grid in responsive.css.
		var grid_opts = {
			id: 't_ak_keys',
			rows: this.api_keys,
			class: 'data_grid key_grid'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [
				`<button class="link" onClick="$P().edit_api_key(${idx})"><b>${config.ui.links.edit}</b></button>`,
				`<button class="link danger" onClick="$P().delete_api_key(${idx})"><b>${config.ui.links.delete}</b></button>`
			];
			
			var nice_status = '';
			if (item.active) {
				if (item.expires && (app.epoch >= item.expires)) nice_status = `<span class="color_label yellow"><i class="mdi mdi-alert-outline">&nbsp;</i>${config.ui.labels.expired}</span>`;
				else nice_status = `<span class="color_label green"><i class="mdi mdi-check-circle">&nbsp;</i>${config.ui.labels.active}</span>`;
			}
			else {
				nice_status = `<span class="color_label red"><i class="mdi mdi-alert-circle">&nbsp;</i>${config.ui.labels.disabled}</span>`;
			}
			
			var last_used_epoch = get_path( app.state, `api_keys.${item.id}.date` ) || 0;
			
			return [
				'<b>' + self.getNiceAPIKey(item, true) + '</b>',
				'<span class="mono" data-private>' + item.mask + '</span>',
				nice_status,
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="' + self.getNiceDateTimeText(item.created) + '">' + self.getNiceDate(item.created) + '</span>',
				last_used_epoch ? self.getRelativeDateTime(last_used_epoch) : config.ui.labels.never,
				actions.join(' | ')
			];
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			html += `<div class="button default" id="btn_new" onClick="$P().do_new_from_list()"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>${config.ui.buttons.new_api_key}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	do_new_from_list() {
		// start new key
		this.edit_api_key(-1);
	}
	
	edit_api_key(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#APIKeys?sub=edit&id=' + this.api_keys[idx].id );
		else Nav.go( '#APIKeys?sub=new' );
	}
	
	delete_api_key(idx) {
		// delete key from search results
		this.api_key = this.api_keys[idx];
		this.show_delete_api_key_dialog();
	}
	
	go_history() {
		Nav.go( '#ActivityLog?action=api_keys' );
	}
	
	gosub_new(args) {
		// create new API Key
		var html = '';
		app.setWindowTitle('new_api_key');
		
		app.setHeaderNav([ 'api_key_list', 'new_api_key' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_api_key;
			html += `<div class="box_subtitle"><a href="#APIKeys?sub=list">${config.ui.links.back_to_api_key_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		if (this.clone) {
			this.api_key = this.clone;
			delete this.clone;
			app.showMessage('info', 'api_key_clone_draft', 8);
		}
		else {
			this.api_key = { 
				active: 1,
				privileges: copy_object( config.default_user_privileges ),
				roles: [],
				max_per_sec: 0,
				expires: 0
			};
		}
		
		// API Key
		html += this.getFormRow({
			id: 'd_ak_new_key',
			content: this.getFormText({
				id: 'fe_ak_key',
				class: 'monospace',
				spellcheck: 'false',
				readonly: 'readonly',
				value: ('*').repeat(32),
				'data-private': ''
			})
		});
		
		html += this.get_api_key_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().cancel_api_key_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save" id="btn_save" onClick="$P().do_new_api_key()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_key}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ak_status') );
		MultiSelect.init( this.div.find('select[multiple]') );
		$('#fe_ak_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_api_key_edit() {
		// cancel editing API Key and return to list
		$('.button.save').removeClass('primary');
		Nav.go( 'APIKeys?sub=list' );
	}
	
	do_new_api_key() {
		// create new API Key
		app.clearError();
		var api_key = this.get_api_key_form_json();
		if (!api_key) return; // error
		
		if (!api_key.title.length) {
			return app.badField('#fe_ak_title');
		}
		
		this.api_key = api_key;
		
		Dialog.showProgress( 1.0, 'create_api_key' );
		app.api.post( 'app/create_api_key', api_key, this.new_api_key_finish.bind(this) );
	}
	
	new_api_key_finish(resp) {
		// new API Key created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		app.showMessage('success', 'api_key_created');
		
		// show dialog so user can copy plain key (once only)
		var html = '<div class="dialog_box_content maximize">';
		
		// api key
		html += this.getFormRow({
			id: 'd_ak_plain_key',
			content: this.getFormText({
				id: 'fe_ak_plain_key',
				spellcheck: 'false',
				class: 'monospace',
				value: resp.plain_key,
				'data-private': ''
			})
		});
		
		html += '</div>';
		
		var buttons_html = "";
		buttons_html += `<div class="button" onClick="$P().copyAPIKey()"><i class="mdi mdi-clipboard-text-outline">&nbsp;</i>${config.ui.buttons.copy_to_clipboard}</div>`;
		buttons_html += `<div class="button primary" onClick="Dialog.confirm_click(true)"><i class="mdi mdi-close-circle-outline">&nbsp;</i>${config.ui.buttons.close}</div>`;
		
		Dialog.showSimpleDialog('api_key_created', html, buttons_html);
		
		// special mode for key capture
		Dialog.active = 'confirmation';
		Dialog.confirm_callback = function(result) { 
			if (result) Dialog.hide(); 
		};
		Dialog.onHide = function() {
			$('.button.save').removeClass('primary');
			Nav.go( 'APIKeys?sub=list' );
		};
		
		Dialog.autoResize();
	}
	
	gosub_edit(args) {
		// edit API Key subpage
		this.loading();
		app.api.post( 'app/get_api_key', { id: args.id }, this.receive_key.bind(this), this.fullPageError.bind(this) );
	}
	
	copyAPIKey() {
		// copy api key to clipboard
		copyToClipboard( $('#fe_ak_plain_key').val() );
		app.showMessage('info', 'api_key_copied');
	}
	
	receive_key(resp) {
		// edit existing API Key
		var html = '';
		this.api_key = resp.api_key;
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_api_key, { title: this.api_key.title }) );
		
		app.setHeaderNav([
			'api_key_list',
			{ icon: this.api_key.icon || 'key', title: encode_entities(this.api_key.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += config.ui.titles.edit_api_key_details;
			html += `<div class="box_subtitle"><a href="#APIKeys?sub=list">${config.ui.links.back_to_api_key_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		// id
		html += this.getFormRow({
			id: 'd_ak_id',
			content: this.getFormText({
				id: 'fe_ak_id',
				class: 'monospace',
				spellcheck: 'false',
				disabled: 'disabled',
				value: this.api_key.id
			}),
			suffix: this.getFormIDCopier()
		});
		
		// API Key
		html += this.getFormRow({
			id: 'd_ak_key',
			content: this.getFormText({
				id: 'fe_ak_key',
				class: 'monospace',
				spellcheck: 'false',
				disabled: 'disabled',
				value: this.api_key.mask,
				'data-private': ''
			})
		});
		
		html += this.get_api_key_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_api_key_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_api_key_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_clone()"><i class="mdi mdi-content-copy">&nbsp;</i><span>${config.ui.buttons.clone}</span></div>`;
			html += `<div class="button secondary mobile_hide" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			// html += '<div class="button secondary mobile_hide" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>History...</span></div>';
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_api_key()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ak_status') );
		MultiSelect.init( this.div.find('select[multiple]') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('API key');
	}
	
	do_clone() {
		// make copy of api key and jump over to new
		app.clearError();
		var api_key = this.get_api_key_form_json();
		if (!api_key) return; // error
		
		var clone = deep_copy_object(api_key);
		clone.title = substitute( config.ui.titles.copy_of, { title: clone.title } );
		delete clone.id;
		delete clone.key;
		delete clone.mask;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		
		this.clone = clone;
		$('.button.save').removeClass('primary');
		Nav.go('APIKeys?sub=new');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var api_key = this.get_api_key_form_json();
		if (!api_key) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.api_key.name,
			dataType: 'api_key',
			api: this.args.id ? 'update_api_key' : 'create_api_key',
			data: api_key
		});
	}
	
	go_edit_history() {
		Nav.go( '#ActivityLog?action=api_keys&query=' + this.api_key.id );
	}
	
	do_save_api_key() {
		// save changes to api key
		app.clearError();
		var api_key = this.get_api_key_form_json();
		if (!api_key) return; // error
		
		this.api_key = api_key;
		
		Dialog.showProgress( 1.0, 'save_api_key' );
		app.api.post( 'app/update_api_key', api_key, this.save_api_key_finish.bind(this) );
	}
	
	save_api_key_finish(resp) {
		// new API Key saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'APIKeys?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'api_key_saved');
	}
	
	show_delete_api_key_dialog() {
		// show dialog confirming api key delete action
		var self = this;
		var message = substitute( config.ui.messages.api_key_delete_confirm, { title: encode_entities(this.api_key.title) } );
		
		Dialog.confirmDanger( 'delete_api_key', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_api_key' );
				app.api.post( 'app/delete_api_key', self.api_key, self.delete_api_key_finish.bind(self) );
			}
		} );
	}
	
	delete_api_key_finish(resp) {
		// finished deleting API Key
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('APIKeys?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.api_key_deleted, { title: encode_entities(this.api_key.title) }) );
	}
	
	get_api_key_edit_html() {
		// get html for editing an API Key (or creating a new one)
		var html = '';
		var api_key = this.api_key;
		
		// status
		html += this.getFormRow({
			id: 'd_ak_status',
			content: this.getFormMenuSingle({
				id: 'fe_ak_status',
				value: api_key.active ? '1' : '0'
			})
		});
		
		// title
		html += this.getFormRow({
			id: 'd_ak_title',
			content: this.getFormText({
				id: 'fe_ak_title',
				spellcheck: 'false',
				value: api_key.title
			})
		});
		
		// description
		html += this.getFormRow({
			id: 'd_ak_desc',
			content: this.getFormTextarea({
				id: 'fe_ak_desc',
				rows: 5,
				value: api_key.description
			})
		});
		
		// roles
		html += this.getFormRow({
			id: 'd_ak_roles',
			content: this.getFormMenuMulti({
				id: 'fe_ak_roles',
				options: app.roles,
				values: api_key.roles || [],
				default_icon: 'account-group-outline',
				onChange: '$P().onRoleChange(this)',
				'data-hold': 1
			})
		});
		
		// privilege list
		html += this.getFormRow({
			id: 'd_ak_privs',
			content: this.getFormMenuMulti({
				id: 'fe_ak_privs',
				options: config.ui.privilege_list,
				values: hash_keys_to_array( api_key.privileges ),
				default_icon: 'card-bulleted-outline',
				onChange: '$P().onPrivChange(this)',
				'data-hold': 1,
				'data-volatile': 1,
				'data-admin_set': api_key.privileges.admin ? 1 : '',
				'data-inherited': this.getInheritedPrivList(api_key.roles || []).join(','),
				'data-itooltip': config.ui.tooltips.inherited_from_role
			})
		});
		
		// rate limit
		html += this.getFormRow({
			id: 'd_ak_limit',
			content: this.getFormText({
				id: 'fe_ak_limit',
				type: 'number',
				value: api_key.max_per_sec || 0
			})
		});
		
		// expiration date
		html += this.getFormRow({
			id: 'd_ak_expires',
			content: this.getFormText({
				id: 'fe_ak_expires',
				type: 'date',
				value: api_key.expires ? yyyy_mm_dd(api_key.expires, '-') : ''
			})
		});
		
		return html;
	}
	
	getInheritedPrivList(roles) {
		// compute inherited privs from role list
		var privs = {};
		
		roles.forEach( function(role_id) {
			var role = find_object( app.roles, { id: role_id } );
			if (!role || !role.enabled) return; // disabled or deleted role
			merge_hash_into( privs, role.privileges );
		} );
		
		return Object.keys(privs);
	}
	
	onRoleChange(elem) {
		// roles changed, recalc inherited privs
		var $elem = $(elem);
		var roles = $elem.val();
		
		var priv_list = this.getInheritedPrivList(roles);
		this.div.find('#fe_ak_privs').data('inherited', priv_list.join(',')).trigger('change');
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
	
	get_api_key_form_json() {
		// get api key elements from form, used for new or edit
		var api_key = this.api_key;
		
		api_key.active = parseInt( $('#fe_ak_status').val() );
		api_key.title = $('#fe_ak_title').val().trim();
		api_key.description = $('#fe_ak_desc').val();
		api_key.privileges = array_to_hash_keys( $('#fe_ak_privs').val(), true );
		api_key.roles = $('#fe_ak_roles').val();
		api_key.max_per_sec = Number( $('#fe_ak_limit').val() );
		
		api_key.expires = $('#fe_ak_expires').val();
		if (api_key.expires.length) {
			api_key.expires = parse_date( api_key.expires + ' 00:00:00' );
		}
		else api_key.expires = 0;
		
		return api_key;
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		delete this.api_keys;
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
