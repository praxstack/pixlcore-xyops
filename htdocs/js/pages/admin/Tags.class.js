// Admin Page -- Tag Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Tags = class Tags extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'et';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_tags', 'edit_tags', 'delete_tags')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show tag list
		app.setWindowTitle('tag_list');
		app.setHeaderTitle('tag_list');
		
		// use tags in app cache
		this.receive_tags({
			code: 0,
			rows: app.tags,
			list: { length: app.tags.length }
		});
	}
	
	receive_tags(resp) {
		// receive all tags from server, render them sorted
		var html = '';
		if (!resp.rows) resp.rows = [];
		if (!this.active) return; // sanity
		
		// sort by title ascending
		this.tags = resp.rows.sort( function(a, b) {
			return a.title.toLowerCase().localeCompare( b.title.toLowerCase() );
		} );
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.all_tags;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .tag_grid in responsive.css.
		var grid_opts = {
			id: 't_tl_tags',
			rows: this.tags,
			class: 'data_grid tag_grid'
		};
		
		var self = this;
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_tags')) actions.push( '<button class="link" onClick="$P().edit_tag('+idx+')"><b>' + config.ui.links.edit + '</b></button>' );
			if (app.hasPrivilege('delete_tags')) actions.push( '<button class="link danger" onClick="$P().delete_tag('+idx+')"><b>' + config.ui.links.delete + '</b></button>' );
			
			return [
				'<b>' + self.getNiceTag(item, !!app.hasPrivilege('edit_tags')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				self.getNiceUser(item.username, app.isAdmin()),
				
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				'<span title="'+self.getNiceDateTimeText(item.modified)+'">'+self.getNiceDate(item.modified)+'</span>',
				
				actions.join(' | ')
			];
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_tags', 'edit_tags')) html += '<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>' + config.ui.buttons.import_file + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.revision_history + '</span></div>';
			if (app.hasPrivilege('create_tags')) html += '<div class="button default" id="btn_new" onClick="$P().edit_tag(-1)"><i class="mdi mdi-tag-plus-outline">&nbsp;</i><span>' + config.ui.buttons.new_tag + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	edit_tag(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Tags?sub=edit&id=' + this.tags[idx].id );
		else Nav.go( '#Tags?sub=new' );
	}
	
	delete_tag(idx) {
		// delete tag from search results
		this.tag = this.tags[idx];
		this.show_delete_tag_dialog();
	}
	
	go_history() {
		Nav.go( '#Tags?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([
			'tag_list',
			'tag_revision_history'
		]);
		app.setWindowTitle( config.ui.titles.tag_revision_history );
		
		this.goRevisionHistory({
			activityType: 'tags',
			itemKey: 'tag',
			editPageID: 'Tags',
			itemMenu: {
				label: '<i class="icon mdi mdi-tag-multiple-outline">&nbsp;</i>' + config.ui.labels.tag_filter,
				options: [['', config.ui.menu_bits.any_tag]].concat( app.tags ),
				default_icon: 'tag-outline'
			}
		});
	}
	
	gosub_new(args) {
		// create new tag
		var html = '';
		app.setWindowTitle('new_tag');
		
		app.setHeaderNav([
			'tag_list',
			'new_tag'
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.create_new_tag;
			html += `<div class="box_subtitle"><a href="#Tags?sub=list">${config.ui.links.back_to_tag_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.tag = {
			id: "",
			title: "",
			icon: "tag-outline"
		};
		
		html += this.get_tag_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button phone_collapse" onClick="$P().cancel_tag_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			html += '<div class="button save" id="btn_save" onClick="$P().do_new_tag()"><i class="mdi mdi-tag-plus-outline">&nbsp;</i><span>' + config.ui.buttons.create_tag + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		$('#fe_et_title').focus();
		SingleSelect.init( this.div.find('#fe_et_icon') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_tag_edit() {
		// cancel editing tag and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#Tags?sub=list' );
	}
	
	do_new_tag(force) {
		// create new tag
		app.clearError();
		var tag = this.get_tag_form_json();
		if (!tag) return; // error
		
		this.tag = tag;
		
		Dialog.showProgress( 1.0, 'create_tag' );
		app.api.post( 'app/create_tag', tag, this.new_tag_finish.bind(this) );
	}
	
	new_tag_finish(resp) {
		// new tag created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Tags?sub=list');
		app.showMessage('success', 'tag_created');
	}
	
	gosub_edit(args) {
		// edit tag subpage
		this.loading();
		app.api.post( 'app/get_tag', { id: args.id }, this.receive_tag.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_tag(resp) {
		// edit existing tag
		var html = '';
		
		if (this.args.rollback && this.rollbackData) {
			resp.tag = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.tag.revision }));
		}
		
		this.tag = resp.tag;
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_tag, { title: this.tag.title }) );
		
		app.setHeaderNav([
			'tag_list',
			{ icon: this.tag.icon || 'tag-outline', title: encode_entities(this.tag.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += `<div class="button icon right secondary sm_hide" title="${encode_attrib_entities(config.ui.tooltips.job_history)}" onClick="$P().go_job_history()"><i class="mdi mdi-cloud-search-outline"></i></div>`;
			html += config.ui.titles.edit_tag_details;
			html += `<div class="box_subtitle"><a href="#Tags?sub=list">${config.ui.links.back_to_tag_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_tag_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button cancel mobile_collapse" onClick="$P().cancel_tag_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.close + '</span></div>';
			html += '<div class="button danger mobile_collapse" onClick="$P().show_delete_tag_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>' + config.ui.buttons.delete + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			// html += '<div class="button secondary mobile_collapse" onClick="$P().go_edit_history()"><i class="mdi mdi-history">&nbsp;</i><span>History...</span></div>';
			html += '<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_tag()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.save_changes + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_et_icon') );
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('tag');
	}
	
	go_job_history() {
		// jump over to job history for tag
		Nav.go( 'Search?tags=' + this.tag.id );
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var tag = this.get_tag_form_json();
		if (!tag) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.tag.name,
			dataType: 'tag',
			api: this.args.id ? 'update_tag' : 'create_tag',
			data: tag
		});
	}
	
	go_edit_history() {
		Nav.go( '#Tags?sub=history&id=' + this.tag.id );
	}
	
	do_save_tag() {
		// save changes to tag
		app.clearError();
		var tag = this.get_tag_form_json();
		if (!tag) return; // error
		
		this.tag = tag;
		
		Dialog.showProgress( 1.0, 'save_tag' );
		app.api.post( 'app/update_tag', tag, this.save_tag_finish.bind(this) );
	}
	
	save_tag_finish(resp) {
		// new tag saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Tags?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'tag_saved');
	}
	
	show_delete_tag_dialog() {
		// show dialog confirming tag delete action
		var self = this;
		
		var message = substitute(config.ui.messages.tag_delete_confirm, { title: encode_entities(this.tag.title) });
		Dialog.confirmDanger( 'delete_tag', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
			if (result) {
				Dialog.showProgress( 1.0, 'delete_tag' );
				app.api.post( 'app/delete_tag', self.tag, self.delete_tag_finish.bind(self) );
			}
		} );
	}
	
	delete_tag_finish(resp) {
		// finished deleting tag
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Tags?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.tag_deleted, { title: encode_entities(this.tag.title) }));
	}
	
	get_tag_edit_html() {
		// get html for editing an tag (or creating a new one)
		var html = '';
		var tag = this.tag;
		
		if (tag.id) {
			// tag id
			html += this.getFormRow({
				id: 'd_et_id',
				content: this.getFormText({
					id: 'fe_et_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: tag.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_et_title',
			content: this.getFormText({
				id: 'fe_et_title',
				spellcheck: 'false',
				value: tag.title
			})
		});
		
		html += this.getFormRow({
			id: 'd_et_icon',
			content: this.getFormMenuSingle({
				id: 'fe_et_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: tag.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_et_notes',
			content: this.getFormTextarea({
				id: 'fe_et_notes',
				rows: 5,
				value: tag.notes
			})
		});
		
		return html;
	}
	
	get_tag_form_json() {
		// get api key elements from form, used for new or edit
		var tag = this.tag;
		
		tag.title = $('#fe_et_title').val().trim();
		tag.icon = $('#fe_et_icon').val().replace(/^mdi\-/, '');
		tag.notes = $('#fe_et_notes').val();
		
		if (!tag.title.length) {
			return app.badField('#fe_et_title');
		}
		
		return tag;
	}
	
	onDataUpdate(key, data) {
		// refresh list if tags were updated
		if ((key == 'tags') && (this.args.sub == 'list')) this.gosub_list(this.args);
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
