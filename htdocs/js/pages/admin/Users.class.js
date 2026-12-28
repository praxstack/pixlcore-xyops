// Admin Page -- Users

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Users = class Users extends Page.PageUtils {
	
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
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// list all users
		app.setWindowTitle('user_list');
		app.setHeaderTitle('user_list');
		
		// show user list
		this.loading();
		if (!args.offset) args.offset = 0;
		if (!args.limit) args.limit = config.items_per_page;
		app.api.post( 'user/admin_get_users', copy_object(args), this.receive_users.bind(this) );
	}
	
	receive_users(resp) {
		// receive page of users from server, render it
		var self = this;
		var args = this.args;
		var html = '';
		if (!this.active) return; // sanity
		
		this.lastUsersResp = resp;
		this.users = [];
		if (resp.rows) this.users = resp.rows;
		
		// sort users if they fit onto a single page
		if ((args.offset == 0) && (resp.list.length <= args.limit)) {
			this.users.sort( function(a, b) {
				return a.full_name.toLowerCase().localeCompare( b.full_name.toLowerCase() );
			} );
		}
		
		html += '<div class="box">';
		
		html += '<div class="box_title">';
			html += config.ui.titles.user_accounts;
			html += '<div class="box_title_widget" style="overflow:visible">';
				html += '<i class="mdi mdi-magnify" onClick="$(\'#fe_ul_search\').focus()">&nbsp;</i>';
				html += this.getFormText({ id: 'fe_ul_search' });
			html += '</div>';
			html += '<div class="clear"></div>';
		html += '</div>';
		
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .user_grid in responsive.css.
		var grid_args = {
			id: 't_ul_users',
			resp: resp,
			class: 'data_grid user_grid',
			offset: args.offset || 0,
			limit: args.limit,
			primary: true
		};
		
		var ui = config.ui.pages.Users;
		
		html += this.getPaginatedGrid( grid_args, function(user, idx) {
			var actions = [
				'<button class="link" onClick="$P().edit_user('+idx+')"><b>' + config.ui.links.edit + '</b></button>',
				'<button class="link danger" onClick="$P().delete_user('+idx+')"><b>' + config.ui.links.delete + '</b></button>'
			];
			var privs = self.getComputedPrivileges(user);
			
			return [
				'<b>' + self.getNiceUser(user, true) + '</b>',
				'<span class="mono" data-private>' + user.username + '</span>',
				'<a href="mailto:'+user.email+'" data-private>'+user.email+'</a>',
				user.active ? '<span class="color_label green"><i class="mdi mdi-check-circle">&nbsp;</i>' + config.ui.labels.active + '</span>' : '<span class="color_label red"><i class="mdi mdi-alert-circle">&nbsp;</i>' + config.ui.labels.suspended + '</span>',
				privs.admin ? '<span class="color_label purple"><i class="mdi mdi-lock">&nbsp;</i>' + ui.account_types.admin + '</span>' : '<span class="color_label gray">' + ui.account_types.standard + '</span>',
				'<span title="'+self.getNiceDateTimeText(user.created)+'">'+self.getNiceDate(user.created)+'</span>',
				actions.join(' | ')
			];
		} );
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			html += '<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.revision_history + '</span></div>';
			html += '<div class="button default" id="btn_new" onClick="$P().edit_user(-1)"><i class="mdi mdi-account-plus">&nbsp;</i><span>' + config.ui.buttons.new_user + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
		
		setTimeout( function() {
			$('#fe_ul_search').keypress( function(event) {
				if (event.keyCode == '13') { // enter key
					event.preventDefault();
					$P().do_user_search( $('#fe_ul_search').val() );
				}
			} )
			.blur( function() { app.hideMessage(250); } )
			.keydown( function() { app.hideMessage(); } );
		}, 1 );
	}
	
	getComputedPrivileges(user) {
		// combine user privs with all assigned roles
		var self = this;
		var privs = copy_object( user.privileges || {} );
		
		(user.roles || []).forEach( function(role_id) {
			var role = find_object( app.roles, { id: role_id } );
			if (role && role.enabled && role.privileges) merge_hash_into( privs, role.privileges );
		} );
		
		return privs;
	}
	
	do_user_search(text) {
		// see if user exists, edit if so
		// exact username
		var self = this;
		app.clearError();
		
		app.api.post( 'user/admin_get_user', { username: text }, 
			function(resp) {
				if (!self.active) return; // sanity
				Nav.go('Users?sub=edit&username=' + text);
			},
			function(resp) {
				app.doError('user_not_found', { username: encode_entities(text) });
			}
		);
	}
	
	edit_user(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Users?sub=edit&username=' + this.users[idx].username );
		else Nav.go( '#Users?sub=new' );
	}
	
	delete_user(idx) {
		// delete user from search results
		this.user = this.users[idx];
		this.show_delete_account_dialog();
	}
	
	go_history() {
		Nav.go( '#ActivityLog?action=users' );
	}
	
	gosub_new(args) {
		// create new user
		var html = '';
		app.setWindowTitle('new_user');
		
		app.setHeaderNav([
			'user_list',
			'new_user'
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.add_new_user;
			html += `<div class="box_subtitle"><a href="#Users?sub=list">${config.ui.links.back_to_user_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.user = { 
			active: 1,
			privileges: copy_object( config.default_user_privileges )
		};
		
		html += this.get_user_edit_html();
		
		// notify user
		html += this.getFormRow({
			id: 'd_eu_send_email',
			content: this.getFormCheckbox({
				id: 'fe_eu_send_email',
				checked: true
			})
		});
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button phone_collapse" onClick="$P().cancel_user_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
			html += '<div class="button save" id="btn_save" onClick="$P().do_new_user()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.create_user + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_eu_status') );
		MultiSelect.init( this.div.find('select[multiple]') );
		$('#fe_eu_username').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_user_edit() {
		// cancel editing user and return to list
		$('.button.save').removeClass('primary');
		Nav.go( 'Users?sub=list' );
	}
	
	do_new_user() {
		// create new user
		app.clearError();
		var user = this.get_user_form_json();
		if (!user) return; // error
		
		if (!user.username.length) {
			return app.badField('#fe_eu_username');
		}
		if (!user.username.match(/^[\w\-\.]+$/)) {
			return app.badField('#fe_eu_username', config.ui.errors.new_user_invalid_username);
		}
		if (!user.email.length) {
			return app.badField('#fe_eu_email');
		}
		if (!user.email.match(/^\S+\@\S+$/)) {
			return app.badField('#fe_eu_email', config.ui.errors.new_user_invalid_email);
		}
		if (!user.full_name.length) {
			return app.badField('#fe_eu_fullname');
		}
		if (!user.password.length) {
			return app.badField('#fe_eu_password');
		}
		
		user.send_email = $('#fe_eu_send_email').is(':checked') ? 1 : 0;
		
		this.user = user;
		
		Dialog.showProgress( 1.0, 'create_user' );
		app.api.post( 'user/admin_create', user, this.new_user_finish.bind(this) );
	}
	
	new_user_finish(resp) {
		// new user created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go( 'Users?sub=list' );
		
		app.showMessage('success', 'user_created');
	}
	
	gosub_edit(args) {
		// edit user subpage
		this.loading();
		
		app.api.post( 'user/admin_get_user', { username: args.username }, this.receive_user.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_user(resp) {
		// edit existing user
		var html = '';
		if (!this.active) return; // sanity
		
		this.user = resp.user;
		
		app.setWindowTitle( substitute(config.ui.titles.edit_user, { username: this.args.username }) );
		
		app.setHeaderNav([
			'user_list',
			{ icon: this.user.icon || 'account', title: encode_entities(this.user.full_name || this.user.username) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += config.ui.titles.edit_user_details;
			html += `<div class="box_subtitle"><a href="#Users?sub=list">${config.ui.links.back_to_user_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_user_edit_html();
		
		// reset lockout
		html += this.getFormRow({
			id: 'd_eu_unlock',
			content: this.getFormCheckbox({
				id: 'fe_eu_unlock',
				checked: false
			})
		});
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button cancel mobile_collapse" onClick="$P().cancel_user_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.close + '</span></div>';
			html += '<div class="button danger mobile_collapse" onClick="$P().show_delete_account_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>' + config.ui.buttons.delete + '</span></div>';
			html += '<div class="button danger mobile_collapse" onClick="$P().logout_all()"><i class="mdi mdi-power-standby">&nbsp;</i><span>' + config.ui.buttons.logout_user + '</span></div>';
			// html += '<div class="button secondary mobile_collapse" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>History...</span></div>';
			html += '<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_user()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.save_changes + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_eu_status') );
		MultiSelect.init( this.div.find('select[multiple]') );
		$('#fe_eu_username').attr('disabled', true);
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('user');
	}
	
	go_edit_history() {
		Nav.go( '#ActivityLog?action=users&query=' + this.user.username.replace(/\W+/g, '_') );
	}
	
	do_save_user() {
		// save changes to user
		app.clearError();
		var user = this.get_user_form_json();
		if (!user) return; // error
		
		// if changing password, give server a hint
		if (user.password) {
			user.new_password = user.password;
			delete user.password;
		}
		
		// optional lockout reset
		if ($('#fe_eu_unlock').is(':checked')) user.unlock = true;
		
		this.user = user;
		Dialog.showProgress( 1.0, 'save_user' );
		
		app.api.post( 'user/admin_update', this.user, this.save_user_finish.bind(this) );
	}
	
	save_user_finish(resp) {
		// user saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Users?sub=list' );
		this.div.find('#fe_eu_password').val('');
		this.triggerSaveComplete();
		app.showMessage('success', 'user_saved');
		
		// if we edited ourself, update header
		if (this.args.username == app.username) {
			app.user = resp.user;
			app.applyUserRoles();
			app.updateHeaderInfo();
		}
	}
	
	show_delete_account_dialog() {
		// show dialog confirming account delete action
		var self = this;
		var msg = substitute(config.ui.messages.user_delete_confirm, { username: encode_entities(this.user.username) });
		
		Dialog.confirmDanger( 'delete_user_account', msg, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_user_account' );
				app.api.post( 'user/admin_delete', {
					username: self.user.username
				}, self.delete_user_finish.bind(self) );
			}
		} );
	}
	
	delete_user_finish(resp) {
		// finished deleting, immediately log user out
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Users?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.user_deleted, { username: encode_entities(this.user.username) }));
	}
	
	logout_all() {
		// logout all user sessions, after prompt
		var self = this;
		var user = this.user;
		var username = encode_entities(user.username);
		var msg = substitute(config.ui.messages.user_logout_all_confirm, { username });
		
		Dialog.confirmDanger( 'logout_user_sessions', msg, ['power-standby', config.ui.buttons.logout_all], function(result) {
			if (!result) return;
			Dialog.showProgress( 1.0, 'logout_user_sessions' );
			
			app.api.post( 'app/admin_logout_all', { username: user.username }, function(resp) {
				Dialog.hideProgress();
				app.showMessage('success', substitute(config.ui.messages.user_logout_all_started, { username }));
			} ); // api.post
		} ); // confirmDanger
	}
	
	get_user_edit_html() {
		// get html for editing a user (or creating a new one)
		var html = '';
		var user = this.user;
		
		// user id
		html += this.getFormRow({
			id: 'd_eu_username',
			content: this.getFormText({
				id: 'fe_eu_username',
				class: 'monospace',
				spellcheck: 'false',
				onChange: '$P().checkUserExists(this)',
				value: user.username,
				'data-private': ''
			}),
			suffix: '<div class="checker"></div>'
		});
		
		// status
		html += this.getFormRow({
			id: 'd_eu_status',
			content: this.getFormMenuSingle({
				id: 'fe_eu_status',
				value: user.active ? '1' : '0'
			})
		});
		
		// full name
		html += this.getFormRow({
			id: 'd_eu_fullname',
			content: this.getFormText({
				id: 'fe_eu_fullname',
				spellcheck: 'false',
				value: user.full_name,
				'data-private': ''
			})
		});
		
		// email
		html += this.getFormRow({
			id: 'd_eu_email',
			content: this.getFormText({
				id: 'fe_eu_email',
				type: 'email',
				spellcheck: 'false',
				autocomplete: 'off',
				value: user.email,
				'data-private': ''
			})
		});
		
		// password
		html += this.getFormRow({
			id: user.modified ? 'd_eu_change_password' : 'd_eu_password',
			content: this.getFormText({
				// type: 'password',
				id: 'fe_eu_password',
				class: 'monospace',
				spellcheck: 'false',
				value: ''
			}),
			suffix: `<div class="form_suffix_icon mdi mdi-dice-5" title="${encode_attrib_entities(config.ui.tooltips.generate_random_password)}" onClick="$P().generate_password()"></div>`
		});
		
		// roles
		html += this.getFormRow({
			id: 'd_eu_roles',
			content: this.getFormMenuMulti({
				id: 'fe_eu_roles',
				options: app.roles,
				values: user.roles || [],
				default_icon: 'account-group-outline',
				onChange: '$P().onRoleChange(this)',
				'data-hold': 1
			})
		});
		
		// privilege list
		html += this.getFormRow({
			id: 'd_eu_privs',
			content: this.getFormMenuMulti({
				id: 'fe_eu_privs',
				options: config.ui.privilege_list,
				values: hash_keys_to_array( user.privileges ),
				default_icon: 'card-bulleted-outline',
				onChange: '$P().onPrivChange(this)',
				'data-hold': 1,
				'data-volatile': 1,
				'data-admin_set': user.privileges.admin ? 1 : '',
				'data-inherited': this.getInheritedPrivList(user.roles || []).join(','),
				'data-itooltip': config.ui.tooltips.inherited_from_role
			})
		});
		
		// category privileges
		html += this.getFormRow({
			id: 'd_eu_cats',
			content: this.getFormMenuMulti({
				id: 'fe_eu_cats',
				options: app.categories,
				values: user.categories || [],
				default_icon: 'folder-open-outline',
				'data-hold': 1,
				'data-inherited': this.getInheritedCatList(user.roles || []).join(','),
				'data-itooltip': config.ui.tooltips.inherited_from_role
			})
		});
		
		// group privileges
		html += this.getFormRow({
			id: 'd_eu_groups',
			content: this.getFormMenuMulti({
				id: 'fe_eu_groups',
				options: app.groups,
				values: user.groups || [],
				default_icon: 'server-network',
				'data-hold': 1,
				'data-inherited': this.getInheritedGroupList(user.roles || []).join(','),
				'data-itooltip': config.ui.tooltips.inherited_from_role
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
	
	getInheritedCatList(roles) {
		// compute inherited cats from role list
		var cats = [];
		
		roles.forEach( function(role_id) {
			var role = find_object( app.roles, { id: role_id } );
			if (!role || !role.enabled) return; // disabled or deleted role
			cats = cats.concat( role.categories || [] );
		} );
		
		return [...new Set(cats)]; // remove dupes
	}
	
	getInheritedGroupList(roles) {
		// compute inherited groups from role list
		var cgrps = [];
		
		roles.forEach( function(role_id) {
			var role = find_object( app.roles, { id: role_id } );
			if (!role || !role.enabled) return; // disabled or deleted role
			cgrps = cgrps.concat( role.groups || [] );
		} );
		
		return [...new Set(cgrps)]; // remove dupes
	}
	
	onRoleChange(elem) {
		// roles changed, recalc inherited privs
		var $elem = $(elem);
		var roles = $elem.val();
		
		var priv_list = this.getInheritedPrivList(roles);
		this.div.find('#fe_eu_privs').data('inherited', priv_list.join(',')).trigger('change');
		
		var cat_list = this.getInheritedCatList(roles);
		this.div.find('#fe_eu_cats').data('inherited', cat_list.join(',')).trigger('change');
		
		var cgrp_list = this.getInheritedGroupList(roles);
		this.div.find('#fe_eu_groups').data('inherited', cgrp_list.join(',')).trigger('change');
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
	
	get_user_form_json() {
		// get user elements from form, used for new or edit
		var user = {
			username: trim($('#fe_eu_username').val().toLowerCase()),
			active: parseInt( $('#fe_eu_status').val() ),
			full_name: trim($('#fe_eu_fullname').val()),
			email: trim($('#fe_eu_email').val()),
			password: $('#fe_eu_password').val(),
			roles: $('#fe_eu_roles').val(),
			privileges: array_to_hash_keys( $('#fe_eu_privs').val(), true ),
			categories: $('#fe_eu_cats').val(),
			groups: $('#fe_eu_groups').val()
		};
		return user;
	}
	
	generate_password() {
		// generate random-ish password
		$('#fe_eu_password').val( get_unique_id(8) + '-' + get_unique_id(8) );
	}
	
	onDataUpdate(key, data) {
		// refresh list if groups were updated
		// if ((key == 'users') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
