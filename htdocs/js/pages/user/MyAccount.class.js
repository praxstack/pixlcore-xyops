// User Page -- My Account

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.MyAccount = class MyAccount extends Page.Base {
	
	onInit() {
		// called once at page load
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		
		if (!args) args = {};
		this.args = args;
		
		app.setWindowTitle('my_account');
		app.setHeaderTitle('my_account');
		app.showSidebar(true);
		
		// setup upload system
		ZeroUpload.setURL( '/api/app/upload_avatar' );
		ZeroUpload.setMaxFiles( 1 );
		ZeroUpload.setMaxBytes( 10 * 1024 * 1024 ); // 10 MB
		ZeroUpload.setFileTypes( "image/jpeg", "image/png", "image/gif" );
		ZeroUpload.on('start', this.uploadStart.bind(this) );
		ZeroUpload.on('progress', this.uploadProgress.bind(this) );
		ZeroUpload.on('complete', this.uploadComplete.bind(this) );
		ZeroUpload.on('error', this.uploadError.bind(this) );
		ZeroUpload.init();
		
		this.receiveUser({ user: app.user });
		return true;
	}
	
	receiveUser(resp) {
		var self = this;
		var user = resp.user;
		
		var html = '';
		html += '<form action="post">';
		
		html += '<div class="box">';
		html += `<div class="box_title">${config.ui.titles.edit_account_details}</div>`;
		html += '<div class="box_content">';
		
		// user id
		html += this.getFormRow({
			id: 'd_ma_username',
			content: this.getFormText({
				id: 'fe_ma_username',
				class: 'monospace',
				disabled: true,
				autocomplete: 'off',
				value: app.username,
				'data-private': ''
			})
		});
		
		// sync remote
		if (user.remote) {
			html += this.getFormRow({
				id: 'd_ma_sync',
				content: this.getFormCheckbox({
					id: 'fe_ma_sync',
					checked: user.sync
				})
			});
		}
		
		// full name
		html += this.getFormRow({
			id: 'd_ma_fullname',
			content: this.getFormText({
				id: 'fe_ma_fullname',
				spellcheck: 'false',
				autocomplete: 'off',
				maxlength: 64,
				value: user.full_name,
				'data-private': ''
			})
		});
		
		// email
		html += this.getFormRow({
			id: 'd_ma_email',
			content: this.getFormText({
				id: 'fe_ma_email',
				type: 'email',
				spellcheck: 'false',
				autocomplete: 'off',
				maxlength: 64,
				value: user.email,
				'data-private': ''
			})
		});
		
		if (!user.remote) {
			// current password
			html += this.getFormRow({
				id: 'd_ma_old_password',
				content: this.getFormText({
					type: 'password',
					id: 'fe_ma_old_password',
					class: 'monospace',
					spellcheck: 'false',
					autocomplete: 'off',
					maxlength: 256,
					value: ''
				}),
				suffix: app.get_password_toggle_html()
			});
			
			// new password
			html += this.getFormRow({
				id: 'd_ma_new_password',
				content: `<div class="button danger" onClick="$P().showNewPasswordField(this)"><i class="mdi mdi-account-key">&nbsp;</i>${config.ui.buttons.change_password}</div><div style="display:none">` + this.getFormText({
					type: 'password',
					id: 'fe_ma_new_password',
					class: 'monospace',
					spellcheck: 'false',
					autocomplete: 'off',
					maxlength: 256,
					value: ''
				}) + '</div>',
				suffix: '&nbsp;',
				// suffix: app.get_password_toggle_html()
			});
		}
		
		// icon
		html += this.getFormRow({
			id: 'd_ma_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ma_icon',
				options: [{ id: '', title: config.ui.menu_bits.generic_none }].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: user.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// avatar
		var ava_html = '';
		ava_html += '<div class="simple_grid_horiz">';
		ava_html += '<div id="d_ma_image" class="avatar_edit" style="background-image:url(' + app.getUserAvatarURL(128, true) + ')" onClick="$P().uploadAvatar()"></div>';
		ava_html += `<div class="button small danger" title="${encode_attrib_entities(config.ui.tooltips.delete_avatar_image)}" onClick="$P().deleteAvatar()">&laquo; ${config.ui.buttons.delete_confirm}</div>`;
		ava_html += '</div>';
		html += this.getFormRow({
			id: 'd_ma_avatar',
			content: ava_html
		});
		
		// my roles (read-only)
		html += this.getFormRow({
			id: 'd_ma_roles',
			content: (user.roles || []).map( function(role_id) { 
				return '<div style="margin:5px 0px 5px 0px; color:var(--label-color);"><b>' + self.getNiceRole(role_id, false) + '</b></div>'; 
			} ).join('') || config.ui.labels.none_parens
		});
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button danger" onClick="$P().showDeleteAccountDialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i>${config.ui.buttons.delete_account}</div>`;
			html += `<div class="button primary" onClick="$P().saveChanges()"><i class="mdi mdi-floppy">&nbsp;</i>${config.ui.buttons.save_changes}</div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		html += '</form>';
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ma_icon') );
	}
	
	showNewPasswordField(elem) {
		// hide button, show new password field
		var $elem = $(elem);
		$elem.hide().next().show();
		$elem.closest('.form_row').find('.fr_suffix').html( app.get_password_toggle_html() );
		this.div.find('#fe_ma_new_password').focus();
	}
	
	uploadAvatar() {
		// upload profile pic using ZeroUpload
		ZeroUpload.chooseFiles( {}, app.csrf_token ? { csrf_token: app.csrf_token } : {} );
	}
	
	uploadStart(files, userData) {
		// avatar upload has started
		Dialog.showProgress( 0.0, 'upload_image' );
		Debug.trace('avatar', "Upload started");
	}
	
	uploadProgress(progress) {
		// avatar is on its way
		Dialog.showProgress( progress.amount );
		Debug.trace('avatar', "Upload progress: " + progress.pct);
	}
	
	uploadComplete(response, userData) {
		// avatar upload has completed
		Dialog.hideProgress();
		Debug.trace('avatar', "Upload complete!", response.data);
		
		var data = null;
		try { data = JSON.parse( response.data ); }
		catch (err) {
			app.doError('image_upload_json_parse_error', { error: encode_entities(String(err)) });
		}
		
		if (data && (data.code != 0)) {
			app.doError('image_upload_failed', { error: encode_entities(String(data.description)) });
		}
		
		app.cacheBust = hires_time_now();
		$('#d_ma_image').css( 'background-image', 'url('+app.getUserAvatarURL(128, true)+')' );
		app.updateHeaderInfo(true);
	}
	
	uploadError(type, message, userData) {
		// avatar upload error
		Dialog.hideProgress();
		app.doError('image_upload_failed', { error: encode_entities(String(message)) });
		$('#d_ma_image').css( 'background-image', 'url('+app.getUserAvatarURL(128, true)+')' );
	}
	
	deleteAvatar() {
		// delete user avatar
		var self = this;
		
		app.api.post( 'app/delete_avatar', {
			username: app.username
		}, 
		function(resp) {
			// finished deleting
			if (!self.active) return; // sanity
			$('#d_ma_image').css( 'background-image', 'url('+app.getUserAvatarURL(128, true)+')' );
			app.updateHeaderInfo(true);
		} );
	}
	
	saveChanges() {
		// save changes to user info
		var self = this;
		app.clearError();
		
		var updates = {
			username: app.username,
			full_name: trim($('#fe_ma_fullname').val()),
			email: trim($('#fe_ma_email').val()),
			icon: $('#fe_ma_icon').val()
		};
		
		if (!app.user.remote) {
			var old_password = $('#fe_ma_old_password').val();
			var new_password = $('#fe_ma_new_password').val();
			
			if (new_password.length && !old_password.length) {
				return app.badField('#fe_ma_old_password');
			}
			if (new_password.length) {
				updates.old_password = old_password;
				updates.new_password = new_password;
			}
		}
		if (app.user.remote) {
			updates.sync = !!$('#fe_ma_sync').is(':checked');
		}
		
		Dialog.showProgress( 1.0, 'save_account' );
		
		app.api.post( updates.new_password ? 'user/update' : 'app/user_settings', updates, function(resp) {
			// save complete
			Dialog.hideProgress();
			app.showMessage('success', 'my_account_saved');
			
			if (!app.user.remote) {
				$('#fe_ma_old_password').val('');
				$('#fe_ma_new_password').val('');
			}
			
			app.user = resp.user;
			
			// keep pristine copy of user, for applying roles
			app.origUser = deep_copy_object(app.user);
			app.applyUserRoles();
			
			$('#d_ma_image').css( 'background-image', 'url('+app.getUserAvatarURL(128, true)+')' );
		} );
	}
	
	showDeleteAccountDialog() {
		// show dialog confirming account delete action
		var self = this;
		app.clearError();
		
		if (app.user.remote) {
			return app.doError('my_account_delete_remote');
		}
		if (!$('#fe_ma_old_password').val()) {
			return app.badField('#fe_ma_old_password');
		}
		
		Dialog.confirmDanger( 'delete_my_account', config.ui.messages.my_account_delete_confirm, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_user_account' );
				app.api.post( 'user/delete', {
					username: app.username,
					password: $('#fe_ma_old_password').val()
				}, 
				function(resp) {
					// finished deleting, immediately log user out
					app.doUserLogout();
				} );
			}
		} );
	}
	
	onDeactivate() {
		// called when page is deactivated
		this.div.html( '' );
		return true;
	}
	
};
